import { useRef, useState } from 'react';
import { useConfiguredKycApi } from '@/hooks/useConfiguredKycApi';
import { mergeOcrExtracted } from '@/lib/kycExtract';
import { BANK_ACCOUNT_ERROR, isValidBankAccount, normalizeBankAccount } from '@/lib/bankAccount';
import { isValidIfsc } from '@/lib/ifscLookup';
import { formatPanStatus, formatAadhaarLinkedForPan } from '@/lib/panComprehensive';
import { ApiLoader } from '@/components/common/ApiLoader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DocumentType, ExistingDocument, Verification, downloadDocument, persistDocument } from './revalidationApi';

const definitions: Record<DocumentType, { title: string; fields: Array<[string, string]> }> = {
  pan: { title: 'PAN', fields: [['pan', 'PAN Number'], ['name', 'PAN Holder Name']] },
  gst: { title: 'GST', fields: [['gstin', 'GSTIN'], ['name', 'Legal Name'], ['trade_name', 'Trade Name']] },
  msme: { title: 'MSME / Udyam', fields: [['msme', 'Udyam Number'], ['name', 'Enterprise Name']] },
  bank: { title: 'Bank', fields: [['account', 'Account Number'], ['ifsc', 'IFSC Code'], ['name', 'Account Holder Name'], ['bank_name', 'Bank Name']] },
};

function text(...values: unknown[]): string {
  const value = values.find((item) => typeof item === 'string' || typeof item === 'number');
  return value == null ? '' : String(value);
}
function extractedFields(type: DocumentType, data: Record<string, any>): Record<string, string> {
  if (type === 'pan') return { pan: text(data.pan_number, data.pan, data.id_number).toUpperCase(), name: text(data.full_name, data.holder_name, data.name) };
  if (type === 'gst') return { gstin: text(data.gstin, data.gst_number, data.id_number).toUpperCase(), name: text(data.legal_name, data.legal_business_name), trade_name: text(data.trade_name) };
  if (type === 'msme') return { msme: text(data.udyam_number, data.udyam_registration_number, data.msme_number, data.id_number).toUpperCase(), name: text(data.enterprise_name, data.name) };
  return { account: normalizeBankAccount(text(data.account_number, data.account)), ifsc: text(data.ifsc, data.ifsc_code).toUpperCase(), name: text(data.full_name, data.name_at_bank, data.account_holder_name), bank_name: text(data.bank_name) };
}
function validationError(type: DocumentType, values: Record<string, string>) {
  if (type === 'pan' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(values.pan ?? '')) return 'Enter a valid 10-character PAN.';
  if (type === 'gst' && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(values.gstin ?? '')) return 'Enter a valid 15-character GSTIN.';
  if (type === 'msme' && !/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(values.msme ?? '')) return 'Enter a valid Udyam Registration Number.';
  if (type === 'bank') {
    if (!isValidBankAccount(values.account ?? '')) return BANK_ACCOUNT_ERROR;
    if (!isValidIfsc(values.ifsc)) return 'Enter a valid IFSC Code.';
  }
  return '';
}

interface Props {
  type: DocumentType;
  token: string;
  revalidationId: string;
  values: Record<string, string>;
  result?: Verification;
  document?: ExistingDocument;
  editableFields: string[];
  allowDocument: boolean;
  locked: boolean;
  onValues: (values: Record<string, string>) => void;
  onResult: (result: Verification) => void;
  onDocument: (document: ExistingDocument) => void;
  onBusy: (busy: boolean) => void;
}

export function RevalidationKycCard(props: Props) {
  const { callProvider } = useConfiguredKycApi();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pendingFile = useRef<File | null>(null);
  const ocrPassed = useRef(false);
  const running = useRef(false);
  const definition = definitions[props.type];
  const canVerify = !props.locked && (props.allowDocument || props.editableFields.length > 0);

  function setWorking(value: boolean) { running.current = value; setBusy(value); props.onBusy(value); }

  async function run(file?: File) {
    if (running.current || !canVerify) return;
    setWorking(true); setMessage('');
    let values = { ...props.values };
    try {
      if (file) {
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error('Choose a PDF, JPEG or PNG file up to 10 MB.');
        pendingFile.current = file; ocrPassed.current = false;
        const response = await callProvider({ providerName: `${props.type.toUpperCase()}_OCR`, file });
        setMessage(response.message);
        if (!response.ok || response.success === false) return;
        ocrPassed.current = true;
        const extracted = extractedFields(props.type, mergeOcrExtracted(response.data, response.raw));
        for (const [key, value] of Object.entries(extracted)) if (value && props.editableFields.includes(key)) values[key] = value;
      }
      const invalid = validationError(props.type, values);
      if (invalid) { setMessage(invalid); return; }
      const input = props.type === 'bank'
        ? { account: normalizeBankAccount(values.account), ifsc: values.ifsc, id_number: normalizeBankAccount(values.account) }
        : props.type === 'pan' ? { pan: values.pan, id_number: values.pan }
        : props.type === 'gst' ? { gstin: values.gstin, id_number: values.gstin }
        : { msme: values.msme, id_number: values.msme };
      const response = await callProvider({ providerName: props.type.toUpperCase(), input });
      setMessage(response.message);
      const data = mergeOcrExtracted(response.data, response.raw);
      const passed = response.ok === true && response.success !== false && response.found !== false;
      const result: Verification = { verified: passed, message: response.message, data, input: values };
      if (pendingFile.current && (passed || (!props.document && ocrPassed.current))) {
        const document = await persistDocument(props.token, props.revalidationId, props.type, pendingFile.current);
        props.onDocument(document); pendingFile.current = null; ocrPassed.current = false;
      }
      // Only successful verification changes accepted fields/status. Failed replacements leave them untouched.
      if (passed) {
        props.onValues(values);
        props.onResult(result);
      } else if (!props.result?.verified) {
        props.onResult(result);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Verification could not be completed.');
    } finally { setWorking(false); }
  }

  const details = props.result?.data;
  const panStatus = text(details?.pan_status, details?.status);
  const aadhaar = details?.aadhaar_linked === true ? true : details?.aadhaar_linked === false ? false : null;

  return <Card>
    <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>{definition.title}</CardTitle><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{props.result?.verified ? 'Verified' : 'Not Verified'}</span></div></CardHeader>
    <CardContent className="space-y-4">
      {props.document && <Button variant="link" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left" disabled={busy} onClick={async () => { try { await downloadDocument(props.document!); } catch (error) { setMessage((error as Error).message); } }}>Download {props.document.file_name}</Button>}
      {!props.locked && props.allowDocument && <div className="space-y-2"><Label htmlFor={`${props.type}-document`}>{props.document ? 'Replace Document' : 'Upload Document'}</Label><Input id={`${props.type}-document`} type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void run(file); }} /><p className="text-xs text-muted-foreground">PDF, JPEG or PNG · Maximum 10 MB. Failed replacements preserve your accepted document and verified data.</p></div>}
      {definition.fields.map(([key, label]) => <div key={key} className="space-y-2"><Label htmlFor={`${props.type}-${key}`}>{label}</Label><Input id={`${props.type}-${key}`} value={props.values[key] ?? ''} disabled={busy || props.locked || !props.editableFields.includes(key)} autoComplete="off" onChange={(event) => {
        const value = event.target.value;
        props.onValues({ ...props.values, [key]: ['pan', 'gstin', 'msme', 'ifsc', 'account'].includes(key) ? value.toUpperCase().trim() : value });
        props.onResult({ verified: false });
      }} /></div>)}
      {busy && <ApiLoader label={`Verifying ${definition.title}…`} size="sm" />}
      {(message || props.result?.message) && <div role="status" aria-live="polite" className="break-words rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-medium">{message || props.result?.message}</div>}
      {props.type === 'pan' && props.result?.verified && <dl className="space-y-2 rounded-md bg-muted p-3 text-sm"><div><dt className="text-muted-foreground">PAN Status</dt><dd>{panStatus ? formatPanStatus(panStatus) : 'Not Returned'}</dd></div><div><dt className="text-muted-foreground">Is Aadhaar Linked</dt><dd>{aadhaar === null ? 'Not Returned' : formatAadhaarLinkedForPan(props.values.pan, aadhaar)}</dd></div></dl>}
      {props.type === 'gst' && details && <div className="space-y-2 rounded-md bg-muted p-3 text-sm"><p><span className="text-muted-foreground">GST Status: </span>{text(details.gstin_status, details.gst_status, details.status) || 'Not Returned'}</p><details><summary className="cursor-pointer font-medium">Filing Information</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(details.filing_status ?? details.filing_details ?? details.filing_data ?? 'Not returned by the configured GST provider', null, 2)}</pre></details></div>}
      {canVerify && <Button variant="outline" disabled={busy} onClick={() => void run()}>Verify Entered Details</Button>}
    </CardContent>
  </Card>;
}

export const revalidationFieldKeys = Object.fromEntries(Object.entries(definitions).map(([type, definition]) => [type, definition.fields.map(([key]) => key)])) as Record<DocumentType, string[]>;
