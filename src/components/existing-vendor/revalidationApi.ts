import { supabase } from '@/integrations/supabase/client';

export type DocumentType = 'pan' | 'gst' | 'msme' | 'bank';
export type RegistrationDocumentType = 'gst_certificate' | 'gst_self_declaration' | 'pan_card' | 'msme_certificate' | 'msme_self_declaration' | 'cancelled_cheque' | 'cancelled_cheque_2' | 'financial_docs' | 'dealership_certificate' | 'registration_copy' | 'swift_iban_details';
export type ExistingDocumentType = DocumentType | RegistrationDocumentType;
export interface ExistingDocument {
  id?: string;
  document_type: ExistingDocumentType;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  is_current?: boolean;
}
export interface Verification {
  verified: boolean;
  message?: string;
  data?: Record<string, any>;
  input?: Record<string, string>;
}
export interface RevalidationData {
  pan?: Record<string, string>;
  gst?: Record<string, string>;
  msme?: Record<string, string>;
  bank?: Record<string, string>;
  isMsmeRegistered?: boolean;
  declarationAccepted?: boolean;
  formFormat?: string;
  organization?: Record<string, any>;
  statutory?: Record<string, any>;
  customFieldValues?: Record<string, Record<string, unknown>>;
  [key: string]: any;
}
export interface RevalidationRecord {
  id: string;
  status: string;
  reference_number?: string | null;
  existing_vendor_ref_number?: string | null;
  tenant_id?: string;
  sap_vendor_code?: string;
  existing_vendor_code?: string | null;
  existing_vendor_name?: string | null;
  bp_number?: string;
  vendor_name?: string;
  company_name?: string;
  company_code?: string;
  sap_master_snapshot?: Record<string, any>;
  vendor_submitted_data?: RevalidationData;
  kyc_api_results?: Partial<Record<DocumentType, Verification>>;
  submit_comments?: string;
  clarification_comments?: string;
  clarification_fields?: string[];
}
export interface RevalidationResponse {
  revalidation: RevalidationRecord;
  invitation: Record<string, any>;
  documents: ExistingDocument[];
}

function safeMessage(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000 || /<!doctype|<html|stack trace|sqlstate|service_role|bearer\s/i.test(value)) return fallback;
  return value;
}

async function invoke(name: string, body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  let payload = data;
  if (error && !payload) {
    try {
      const context = (error as any).context;
      const response = context?.response ?? context;
      payload = await response?.clone?.().json();
    } catch { /* use a safe generic message */ }
  }
  const code = payload?.code ?? payload?.status;
  if (code === 'expired' || (error as any)?.context?.status === 410) throw new Error('This link has expired. Please ask your buyer to resend the invitation.');
  if (code === 'invalid') throw new Error('Invalid invitation link. Please contact your buyer.');
  if (code === 'denied' || code === 'email_mismatch') throw new Error('This invitation belongs to a different recipient. Please contact your buyer.');
  if (error || payload?.error || payload?.ok === false) throw new Error(safeMessage(payload?.message ?? payload?.error, 'The request could not be completed. Please try again.'));
  return payload;
}

export async function manageRevalidation(token: string, action: 'get' | 'save' | 'submit' | 'save_document', values: Record<string, unknown> = {}) {
  return invoke('manage-existing-vendor-revalidation', { action, ...(token.startsWith('onBehalfOf:') ? { onBehalfOf: token.slice('onBehalfOf:'.length) } : { token }), ...values });
}

const claims = new Map<string, Promise<void>>();
export function claimRevalidationInvitation(token: string): Promise<void> {
  const existing = claims.get(token);
  if (existing) return existing;
  const promise = (async () => {
    const claim = await invoke('claim-existing-vendor-invite', { token, redirectOrigin: window.location.origin });
    if (!['claimed', 'signin_ready', 'verified', 'already_claimed_same_user'].includes(claim?.status)) throw new Error(safeMessage(claim?.message, 'Unable to open this invitation.'));
    const session = claim.session ?? claim;
    if (session.access_token && session.refresh_token) {
      const { error } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (error) throw new Error('Unable to establish your secure invitation session.');
    } else if (claim.token_hash) {
      const type = claim.otp_type ?? 'magiclink';
      if (!['magiclink', 'invite', 'email', 'signup'].includes(type)) throw new Error('The invitation returned an unsupported sign-in method.');
      const { error } = await supabase.auth.verifyOtp({ token_hash: claim.token_hash, type });
      if (error) throw new Error('Unable to verify this invitation. Please reopen your invitation link.');
    }
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) throw new Error('Your secure session could not be confirmed. Please reopen the invitation.');
    const { error: userError } = await supabase.auth.getUser();
    if (userError) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('Your session has expired. Please reopen your invitation link.');
    }
  })();
  claims.set(token, promise);
  void promise.finally(() => { if (claims.get(token) === promise) claims.delete(token); }).catch(() => {});
  return promise;
}

export async function persistDocument(token: string, revalidationId: string, type: ExistingDocumentType, file: File): Promise<ExistingDocument> {
  const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(-120) || 'document';
  const path = `${revalidationId}/${type}/${crypto.randomUUID()}-${safeName}`;
  const bucket = supabase.storage.from('existing-vendor-documents');
  const { error } = await bucket.upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw new Error('Document upload failed. Your previous document was preserved.');
  const document: ExistingDocument = { document_type: type, file_name: file.name, file_path: path, file_size: file.size, mime_type: file.type };
  try {
    await manageRevalidation(token, 'save_document', { document });
    return document;
  } catch (error) {
    await bucket.remove([path]).catch(() => {});
    throw error;
  }
}

export async function downloadDocument(document: Pick<ExistingDocument, 'file_path' | 'file_name'>) {
  const { data, error } = await supabase.storage.from('existing-vendor-documents').createSignedUrl(document.file_path, 60, { download: document.file_name });
  if (error || !data?.signedUrl) throw new Error('Unable to download this document. Please try again.');
  const link = window.document.createElement('a');
  link.href = data.signedUrl;
  link.rel = 'noopener noreferrer';
  link.target = '_blank';
  link.click();
}
