import { functionErrorMessage } from '@/lib/functionErrors';
import { EXISTING_VENDOR_PAUSE_MESSAGE } from '@/lib/existingVendorAvailability';
import { ExistingVendorVisibilityBoundary } from '@/components/existing-vendor/ExistingVendorVisibilityBoundary';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { HorizontalStepIndicator } from '@/components/vendor/HorizontalStepIndicator';
import { SuccessScreen } from '@/components/vendor/SuccessScreen';
import { SubmissionSuccessDialog } from '@/components/vendor/SubmissionSuccessDialog';
import { OrganizationStep } from '@/components/vendor/steps/OrganizationStep';
import { AddressStep } from '@/components/vendor/steps/AddressStep';
import { ContactStep } from '@/components/vendor/steps/ContactStep';
import { FinancialInfrastructureStep } from '@/components/vendor/steps/FinancialInfrastructureStep';
import { ReviewStep } from '@/components/vendor/steps/ReviewStep';
import { DocumentVerificationStep, VerifiedDocumentData } from '@/components/vendor/steps/DocumentVerificationStep';
import { DynamicStep } from '@/components/vendor/DynamicStep';
import { useDynamicFormSchema } from '@/hooks/useDynamicFormSchema';
import { RegistrationStatus } from '@/components/vendor/RegistrationStatusTracker';
import { VendorFormData, OrganizationDetails, AddressDetails, ContactDetails, StatutoryDetails, BankDetails, FinancialDetails, InfrastructureDetails, QHSEDetails, VendorOriginType, InternationalData, InternationalDocuments, InternationalCompanyDetails, InternationalBankDetails, InternationalClassification, EMPTY_INTERNATIONAL_DATA } from '@/types/vendor';
import { initialFormData, EMPTY_DOMESTIC_SLICES } from '@/lib/vendorRegistrationDefaults';
import { VendorTypeSelector } from '@/components/vendor/steps/international/VendorTypeSelector';
import { IntlDocumentsStep } from '@/components/vendor/steps/international/IntlDocumentsStep';
import { IntlCompanyDetailsStep } from '@/components/vendor/steps/international/IntlCompanyDetailsStep';
import { IntlBankDetailsStep } from '@/components/vendor/steps/international/IntlBankDetailsStep';
import { IntlClassificationStep } from '@/components/vendor/steps/international/IntlClassificationStep';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { FileText, Building2 as Building2Icon, Landmark, Award } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useVendorRegistration } from '@/hooks/useVendorRegistration';
import { HelpCircle, Phone, Mail, MessageSquare, X, Save, ChevronLeft, ChevronRight, Send, Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { isDeadSessionError, purgeDeadLocalSession } from '@/lib/authSessionCleanup';
import ramkyLogo from '@/assets/ramky-logo-transparent.png';
import registrationCollage from '@/assets/ramky-registration-collage.jpeg';

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { AutoSaveIndicator, type AutoSaveState } from '@/components/vendor/AutoSaveIndicator';

import { useTenants } from '@/hooks/useTenant';
import { useTenantContext } from '@/hooks/useTenantContext';
import { useAuth } from '@/hooks/useAuth';
import { safeUUID } from '@/lib/uuid';
import { normalizeRegisteredState } from '../../supabase/functions/_shared/sap-registered-address';
import type { RevalidationResponse } from '@/components/existing-vendor/revalidationApi';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DocumentStorageBucketProvider } from '@/components/vendor/PersistedFileActions';


// 6-step built-in registration flow — Step 1 is the OCR + verification gate.
// Custom admin-defined tabs are inserted between step 5 (Fin/Infra) and the
// final Review step at runtime.
const builtInSteps = [
  { id: 1, title: 'Document Verification', description: '' },
  { id: 2, title: 'Organization Profile', description: '' },
  { id: 3, title: 'Contact Details', description: '' },
  { id: 4, title: 'Financial & Infrastructure', description: '' },
  // Custom tabs slot in here at runtime (ids 5..N-1)
  // Review is always the last step
];
const REVIEW_TITLE = 'Review & Submit';
const REVIEW_DESCRIPTION = 'Verify and submit application';

// International flow — 4 tabs + Review
const internationalSteps = [
  { id: 1, title: 'Documents Upload', description: 'Registration copy & SWIFT/IBAN proof', icon: FileText },
  { id: 2, title: 'Company Details', description: 'Company, address, contact & email', icon: Building2Icon },
  { id: 3, title: 'Company Bank Details', description: 'Account, SWIFT, IBAN (optional)', icon: Landmark },
  { id: 4, title: 'Classification', description: 'Material group, category & source', icon: Award },
];

// Mandatory-field completeness for domestic steps.
// Kept in sync with each step's zod schema (mandatory subset only).
// Shared by the resume logic and pre-submit gating so both agree.
// Keep each case aligned with the corresponding step's zod schema.
// Do not require fields here that the step itself treats as optional.
function isDomesticStepComplete(
  step: number,
  data: VendorFormData,
  verified?: VerifiedDocumentData,
): boolean {
  const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  const emailOk = (v: unknown) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const phoneOk = (v: unknown) => typeof v === 'string' && /^\d{10}$/.test(v);
  const pinOk = (v: unknown) => typeof v === 'string' && /^\d{6}$/.test(v);

  switch (step) {
    case 1: {
      if (!verified) return false;
      if (verified.step1Status?.allDone) return true;
      const gstOk =
        verified.isGstRegistered === true
          ? !!verified.gst
          : verified.isGstRegistered === false
            ? !!verified.gstSelfDeclarationFile
            : false;
      const msmeOk = verified.isMsmeRegistered === false
        ? !!verified.msmeSelfDeclarationFile
        : !!verified.msme;
      return gstOk && !!verified.pan && msmeOk && !!verified.bank;
    }
    case 2: {
      const o = data.organization;
      return (
        nonEmpty(o?.legalName) &&
        nonEmpty(o?.industryType) &&
        nonEmpty(o?.organizationType)
      );
    }
    case 3: {
      const a = data.address;
      return (
        typeof a?.registeredAddress === 'string' && a.registeredAddress.trim().length >= 5 &&
        nonEmpty(a?.registeredCity) &&
        nonEmpty(a?.registeredState) &&
        pinOk(a?.registeredPincode) &&
        emailOk(a?.registeredEmail) &&
        phoneOk(a?.registeredContact1)
      );
    }
    case 4: {
      // Financial & Infrastructure has no mandatory fields. Its own tab
      // handles format validation on Continue, so blank values must not block
      // final submit.
      return true;
    }
    default:
      return true;
  }
}

interface VendorRegistrationProps {
  registrationMode?: 'new' | 'existing';
  existingRevalidation?: RevalidationResponse | null;
  existingAccessToken?: string;
  onExistingRevalidationChange?: (response: RevalidationResponse) => void;
}

export default function VendorRegistration(props: VendorRegistrationProps) {
  const [params] = useSearchParams();
  const token = params.get('token');
  const invitationId = params.get('onBehalfOf');
  const needsProcessCheck = props.registrationMode !== 'existing' && !!(token || invitationId);
  const check = useQuery({
    queryKey: ['registration-invitation-process', token, invitationId],
    enabled: needsProcessCheck,
    retry: false,
    queryFn: async () => {
      if (invitationId) {
        const { data, error } = await supabase.from('vendor_invitations').select('onboarding_type').eq('id', invitationId).maybeSingle();
        if (error || !data) throw new Error('On-behalf invitation not found or you do not have access.');
        return data.onboarding_type === 'existing_vendor' ? 'existing' : 'new';
      }
      const { data, error } = await supabase.functions.invoke('claim-vendor-invite', { body: { token, checkOnly: true, attempt: 2 } });
      if (error || data?.error) {
        const message = await functionErrorMessage(error, data);
        if (message === EXISTING_VENDOR_PAUSE_MESSAGE) return 'existing';
        throw new Error(message);
      }
      if (data?.onboarding_type !== 'new_vendor') throw new Error('Unable to verify the invitation process.');
      return 'new';
    },
  });
  if (props.registrationMode === 'existing') return <ExistingVendorVisibilityBoundary><VendorRegistrationContent {...props} /></ExistingVendorVisibilityBoundary>;
  if (needsProcessCheck && check.data === 'existing') return <ExistingVendorVisibilityBoundary><div role="alert" className="p-6">Please use the Existing Vendor registration link.</div></ExistingVendorVisibilityBoundary>;
  if (needsProcessCheck && check.isPending) return <div role="status" className="p-6">Checking invitation…</div>;
  if (needsProcessCheck && check.error) return <div role="alert" className="p-6">{check.error.message}</div>;
  return <VendorRegistrationContent {...props} />;
}

function VendorRegistrationContent({
  registrationMode = 'new',
  existingRevalidation = null,
  existingAccessToken = '',
  onExistingRevalidationChange,
}: VendorRegistrationProps) {
  const isExistingMode = registrationMode === 'existing';
  const existingRecord = existingRevalidation?.revalidation ?? null;
  const existingInvitation = existingRevalidation?.invitation ?? null;
  const isExistingOnBehalf = isExistingMode && existingInvitation?.created_on_behalf === true;
  const existingVendorCode = existingRecord?.existing_vendor_code || existingRecord?.sap_vendor_code || existingInvitation?.sap_vendor_code || '';
  const existingVendorName = existingRecord?.existing_vendor_name || existingRecord?.vendor_name || existingInvitation?.vendor_name || '';
  const [currentStep, setCurrentStep] = useState(1);
  const [submitCommentOpen, setSubmitCommentOpen] = useState(false);
  const [submitComment, setSubmitComment] = useState('');
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [formData, setFormData] = useState<VendorFormData>(initialFormData);
  const [vendorTypeChosen, setVendorTypeChosen] = useState(false);
  const [pendingChoiceType, setPendingChoiceType] = useState<VendorOriginType>('domestic');
  const [verifiedData, setVerifiedData] = useState<VerifiedDocumentData | undefined>(undefined);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [vendorStatusState, setVendorStatusState] = useState<RegistrationStatus>('draft');
  const [submittedReferenceNumber, setSubmittedReferenceNumber] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<{
    open: boolean;
    inviter: { name?: string; email?: string } | null;
    status: 'success' | 'failure';
    vendorIdentity: {
      vendorName?: string;
      vendorEmail?: string;
      vendorPhone?: string;
      contactPerson?: string;
      vendorRef?: string;
      existingVendorRef?: string;
      sapVendorCode?: string;
    } | null;
    errorMessage: string | null;
  }>({ open: false, inviter: null, status: 'success', vendorIdentity: null, errorMessage: null });
  const [pendingPostSubmit, setPendingPostSubmit] = useState(false);
  const [pendingPostSubmitStatus, setPendingPostSubmitStatus] = useState<RegistrationStatus | null>(null);
  const [stepValidationState, setStepValidationState] = useState<Record<number, boolean>>({});
  const [isValidatingToken, setIsValidatingToken] = useState(true);
  // Mirror of isValidatingToken for use inside the auth listener, which is
  // registered once and would otherwise see a stale closure value.
  const isValidatingTokenRef = useRef(true);
  useEffect(() => { isValidatingTokenRef.current = isValidatingToken; }, [isValidatingToken]);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [wrongAccountToken, setWrongAccountToken] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [confirmEmailError, setConfirmEmailError] = useState<string | null>(null);
  const [confirmingEmail, setConfirmingEmail] = useState(false);
  const [invitationToken, setInvitationToken] = useState<string | null>(null);
  const [isTokenMode, setIsTokenMode] = useState(false);
  const [invitationEmail, setInvitationEmail] = useState<string>('');
  const [onBehalfInvitationId, setOnBehalfInvitationId] = useState<string | null>(null);
  const [isBootstrappingOnBehalf, setIsBootstrappingOnBehalf] = useState(false);
  const [showTypeBackConfirm, setShowTypeBackConfirm] = useState(false);
  const [isClearingForBack, setIsClearingForBack] = useState(false);
  const onBehalfBootstrapStartedRef = useRef(false);
  const formDataLoadedRef = useRef(false);
  const [resetNonce, setResetNonce] = useState(0);
  // Bumped whenever a GST identity change reset fires — child step forms
  // watch this to force-accept cleared parent values (bypassing the
  // react-hook-form `keepDirtyValues` behavior for that one cycle).
  const [gstResetKey, setGstResetKey] = useState(0);
  const gstIdentityRef = useRef<string>('');
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, userRole } = useAuth();
  const { data: allTenants } = useTenants();
  const { myTenants, activeTenantId } = useTenantContext();
  const isSuperAdmin = userRole === 'sharvi_admin' || userRole === 'admin';
  const allowedTenants = isSuperAdmin ? (allTenants ?? []) : myTenants;

  // Auto-create the on-behalf invitation when the buyer clicks "Create Vendor"
  // on the Vendor Invitations screen and lands here with ?onBehalf=1. No dialog
  // is shown — the buyer goes straight to the registration form. The vendor's
  // real name/email/phone are captured inside the form and synced back to the
  // invitation row on first save (see useVendorRegistration).
  useEffect(() => {
    if (isExistingMode) return;
    if (onBehalfBootstrapStartedRef.current) return;
    if (searchParams.get('onBehalf') !== '1') return;
    if (searchParams.get('onBehalfOf')) return;
    if (!user?.id) return;
    if (allowedTenants.length === 0) return;

    onBehalfBootstrapStartedRef.current = true;
    setIsBootstrappingOnBehalf(true);

    (async () => {
      try {
        const headerTenantId =
          activeTenantId && allowedTenants.some((t) => t.id === activeTenantId)
            ? activeTenantId
            : null;
        if (!headerTenantId && allowedTenants.length > 1) {
          onBehalfBootstrapStartedRef.current = false;
          setIsBootstrappingOnBehalf(false);
          toast({
            title: 'Select a company',
            description: 'Please select a company in the header before creating a vendor.',
            variant: 'destructive',
          });
          navigate('/admin/invitations');
          return;
        }
        const tenantId = headerTenantId ?? allowedTenants[0].id;
        const token = safeUUID();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 60);
        const placeholderEmail = `onbehalf+${token.slice(0, 8)}@placeholder.local`;
        const { data: inv, error } = await supabase
          .from('vendor_invitations')
          .insert({
            email: placeholderEmail,
            token,
            expires_at: expiresAt.toISOString(),
            tenant_id: tenantId,
            vendor_name: null,
            phone_number: null,
            created_by: user.id,
            created_on_behalf: true,
          })
          .select('*')
          .single();
        if (error) throw error;
        setOnBehalfInvitationId(inv.id);
        setInvitationToken(inv.token);
        setInvitationEmail(inv.email);
        setFormData((prev) => ({
          ...prev,
          organization: { ...prev.organization, buyerCompanyId: tenantId },
        }));
        const next = new URLSearchParams(searchParams);
        next.delete('onBehalf');
        next.set('onBehalfOf', inv.id);
        setSearchParams(next, { replace: true });
      } catch (err: any) {
        onBehalfBootstrapStartedRef.current = false;
        toast({
          title: 'Could not start on-behalf registration',
          description: err?.message || 'Failed to create invitation',
          variant: 'destructive',
        });
        navigate('/admin/invitations');
      } finally {
        setIsBootstrappingOnBehalf(false);
      }
    })();
  }, [searchParams, user?.id, allowedTenants, activeTenantId, navigate, toast, setSearchParams]);





  // True whenever the URL indicates we're in an on-behalf flow, even before
  // the new invitation row finishes bootstrapping. Keeps useVendorRegistration
  // from loading the buyer's previous "self" vendor draft into this session.
  const isOnBehalfMode =
    searchParams.get('onBehalf') === '1' || !!searchParams.get('onBehalfOf');

  // Pick up the on-behalf invitation id from the URL on mount/refresh so the
  // hook below scopes correctly even when the bootstrap effect didn't run
  // (e.g. user refreshed the page after the initial Create Vendor click).
  useEffect(() => {
    if (isExistingMode) return;
    const fromUrl = searchParams.get('onBehalfOf');
    if (fromUrl && !onBehalfInvitationId) {
      setOnBehalfInvitationId(fromUrl);
    }
  }, [searchParams, onBehalfInvitationId]);

  // Load the on-behalf invitation row so we can recover the buyer's tenant
  // (Buyer Company) on refresh — the bootstrap effect only runs on the very
  // first ?onBehalf=1 visit, after which the URL becomes ?onBehalfOf=<id>.
  const { data: onBehalfInvitation } = useQuery({
    queryKey: ['on-behalf-invitation', onBehalfInvitationId],
    enabled: !isExistingMode && !!onBehalfInvitationId && isOnBehalfMode,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vendor_invitations')
        .select('id, tenant_id, email, token')
        .eq('id', onBehalfInvitationId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Seed buyerCompanyId from the invitation once it loads, so the Buyer Company
  // display on the international Company Details step is populated on refresh.
  useEffect(() => {
    if (isExistingMode) return;
    const invTenantId = (onBehalfInvitation as { tenant_id?: string } | null)?.tenant_id;
    if (!invTenantId) return;
    setFormData((prev) =>
      prev.organization.buyerCompanyId
        ? prev
        : { ...prev, organization: { ...prev.organization, buyerCompanyId: invTenantId } },
    );
  }, [onBehalfInvitation]);

  const { saveVendor, submitVendor, resubmitVendor, runValidations, isSaving, isSubmitting, vendorId, vendorStatus, existingFormData, isLoadingVendor, isAuthReady, existingVendor } = useVendorRegistration({
    invitationToken: invitationToken || undefined,
    onBehalfInvitationId: onBehalfInvitationId || undefined,
    isOnBehalfMode,
    registrationMode,
    existingRevalidation,
    existingAccessToken,
    onExistingRevalidationChange,
  });

  // Custom field values keyed by step_key -> field_name -> value
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, Record<string, unknown>>>({});

  // Pull dynamic schema for this vendor's tenant (admin-defined extra tabs)
  const tenantId =
    existingRecord?.tenant_id
    || (existingVendor as { tenant_id?: string } | null)?.tenant_id
    || formData.organization.buyerCompanyId
    || (onBehalfInvitation as { tenant_id?: string } | null)?.tenant_id
    || null;
  const { data: dynamicSchema } = useDynamicFormSchema(tenantId);
  const customSteps = dynamicSchema?.steps || [];
  const fieldsByStep = dynamicSchema?.fieldsByStep || {};

  const isInternational = formData.vendorType === 'international';

  // Build the runtime step list:
  //   Domestic — built-in 1..5 + custom tabs + Review (last)
  //   International — 4 fixed tabs + Review (no custom tabs)
  const registrationSteps = useMemo(() => {
    if (isInternational) {
      const list = internationalSteps.map((s) => ({ id: s.id, title: s.title, description: s.description }));
      list.push({ id: internationalSteps.length + 1, title: REVIEW_TITLE, description: REVIEW_DESCRIPTION });
      return list;
    }
    const list: Array<{ id: number; title: string; description: string; stepKey?: string }> = builtInSteps.map((s) => ({ ...s }));
    customSteps.forEach((cs, i) => {
      list.push({ id: 5 + i, title: cs.step_label, description: cs.step_description || '', stepKey: cs.step_key });
    });
    list.push({ id: 5 + customSteps.length, title: REVIEW_TITLE, description: REVIEW_DESCRIPTION });
    return list;
  }, [customSteps, isInternational]);

  // Hydrate custom values from existing vendor on load
  useEffect(() => {
    const v = existingVendor as { custom_field_values?: Record<string, Record<string, unknown>>; tenant_id?: string; vendor_submitted_data?: { customFieldValues?: Record<string, Record<string, unknown>> } } | null;
    const savedCustomValues = isExistingMode ? v?.vendor_submitted_data?.customFieldValues : v?.custom_field_values;
    if (savedCustomValues && Object.keys(savedCustomValues).length > 0) {
      setCustomFieldValues(savedCustomValues);
    }
    // Seed Buyer Company from the existing draft so it never appears empty when
    // the vendor reopens the invitation link.
    if (v?.tenant_id) {
      setFormData((prev) => prev.organization.buyerCompanyId === v.tenant_id
        ? prev
        : { ...prev, organization: { ...prev.organization, buyerCompanyId: v.tenant_id! } });
    }
  }, [existingVendor]);

  // If the auth session is lost while the form is open, redirect back to the
  // invite/login page so subsequent saves don't fail with confusing RLS errors.
  useEffect(() => {
    let sawInitial = false;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Skip the first auth event entirely — during the invite handoff the
      // invite page's local sign-out can deliver SIGNED_OUT before
      // INITIAL_SESSION, which previously caused a false "Session expired"
      // redirect loop (especially in Incognito where the sessionStorage
      // handoff flag is not shared).
      if (!sawInitial) { sawInitial = true; return; }
      // Only react to an explicit sign-out. A TOKEN_REFRESHED with no session
      // is a transient state during hydration, not a real logout.
      if (event !== 'SIGNED_OUT') return;
      // While the invitation token is still being validated, ignore sign-out
      // events — validateToken() performs its own session check and redirects
      // only if no session is actually available.
      if (isValidatingTokenRef.current) return;
      // A SIGNED_OUT event can arrive late from the invite handoff even though
      // a fresh valid session already exists. Confirm the session is really
      // gone before redirecting, otherwise we bounce back to /vendor/invite
      // and loop forever.
      const tokenParam = invitationToken || searchParams.get('token');
      void (async () => {
        await new Promise((r) => setTimeout(r, 1500));
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) return;
        toast({
          title: 'Session expired',
          description: 'Please reopen the invitation link to continue your registration.',
          variant: 'destructive',
        });
        if (tokenParam) {
          navigate(isExistingMode ? `/revalidate-vendor?token=${tokenParam}` : `/vendor/invite?token=${tokenParam}`);
        } else {
          navigate('/auth');
        }
      })();
    });
    return () => sub.subscription.unsubscribe();
  }, [invitationToken, navigate, toast, searchParams]);



  // Validate token on mount and check authentication
  useEffect(() => {
    const validateToken = async () => {
      if (isExistingMode) {
        setInvitationEmail(String(existingInvitation?.email || ''));
        setIsTokenMode(!isExistingOnBehalf);
        setIsValidatingToken(false);
        return;
      }

      const onBehalfId = searchParams.get('onBehalfOf');
      const token = searchParams.get('token');

      // ─── On-behalf mode (buyer fills the form for a vendor) ──────────────
      if (onBehalfId) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            navigate('/auth');
            return;
          }
          const { data: invRow, error: invErr } = await supabase
            .from('vendor_invitations')
            .select('id, token, email, tenant_id, expires_at, created_on_behalf, vendor_name, phone_number')
            .eq('id', onBehalfId)
            .maybeSingle();
          if (invErr || !invRow) {
            setTokenError('On-behalf invitation not found or you do not have access.');
            setIsValidatingToken(false);
            return;
          }
          setOnBehalfInvitationId(invRow.id);
          setInvitationToken(invRow.token);
          setInvitationEmail(invRow.email);
          setIsTokenMode(false); // do NOT block navigation for buyer
          setIsValidatingToken(false);
          if (invRow.tenant_id) {
            setFormData((prev) =>
              prev.organization.buyerCompanyId === invRow.tenant_id
                ? prev
                : { ...prev, organization: { ...prev.organization, buyerCompanyId: invRow.tenant_id as string } },
            );
          }
          return;
        } catch (err) {
          console.error('On-behalf init error:', err);
          setTokenError('Failed to load on-behalf invitation.');
          setIsValidatingToken(false);
          return;
        }
      }

      // ─── On-behalf bootstrap (buyer launched from Vendor Invitations) ─────
      // Buyer clicked "Create Vendor" and was navigated straight into the form.
      // The invitation row is created automatically by a dedicated effect above
      // (no dialog). Just verify the session and unblock the loading guard so
      // that effect can run and replace the URL with ?onBehalfOf=<id>.
      if (searchParams.get('onBehalf') === '1') {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          navigate('/auth');
          return;
        }
        setIsTokenMode(false);
        setIsValidatingToken(false);
        return;
      }


      if (!token) {

        setTokenError('Access denied. This page requires a valid invitation link.');
        setIsValidatingToken(false);
        return;
      }


      // Validate the token via SECURITY DEFINER RPC (avoids RLS denial)
      try {
        const { data: rows, error } = await supabase
          .rpc('get_invitation_by_token', { _token: token });

        if (error) {
          console.error('Token lookup failed:', error);
          setTokenError('We could not verify your invitation right now. Please try again in a moment.');
          setIsValidatingToken(false);
          return;
        }

        const invitation = Array.isArray(rows) ? rows[0] : rows;
        if (!invitation) {
          setTokenError('Invalid invitation link. Please contact the administrator.');
          setIsValidatingToken(false);
          return;
        }

        const expiresAt = new Date(invitation.expires_at);
        if (expiresAt < new Date()) {
          setTokenError('This Link Has Expired. Please Ask Your Buyer To Resend The Invitation.');
          setIsValidatingToken(false);
          return;
        }

        // Check if user is authenticated. Poll generously because the silent
        // invite sign-in can finish before the auth client has fully persisted
        // and rehydrated the session on this route.
        let session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'] = null;
        let userReady = false;
        let isFreshInviteHandoff = false;
        try {
          isFreshInviteHandoff = window.sessionStorage.getItem('vendorInviteJustSignedIn') === token;
        } catch { /* ignore */ }

        const maxAuthChecks = isFreshInviteHandoff ? 80 : 30;
        for (let i = 0; i < maxAuthChecks; i++) {
          const { data: sessionData } = await supabase.auth.getSession();
          if (isFreshInviteHandoff && sessionData.session?.access_token && sessionData.session.user?.id) {
            session = sessionData.session;
            userReady = true;
            break;
          }
          const { data: userData, error: userErr } = await supabase.auth.getUser();
          if (!isFreshInviteHandoff && sessionData.session?.access_token && isDeadSessionError(userErr)) {
            // Saved login is dead on the server: clear it silently and let the
            // invite handler sign the vendor in fresh (no cache clearing needed).
            await purgeDeadLocalSession();
            navigate(`/vendor/invite?token=${encodeURIComponent(token)}`, { replace: true });
            return;
          }
          if (sessionData.session?.access_token && userData.user?.id) {
            session = sessionData.session;
            userReady = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 100));
        }

        // Always require authentication for vendor registration
        if (!session || !userReady) {
          // Redirect back to the invite handler (never to /auth for vendors)
          navigate(`/vendor/invite?token=${token}`);
          return;
        }

        // Verify the logged-in email matches the invitation email
        if ((session.user.email || '').trim().toLowerCase() !== String(invitation.email || '').trim().toLowerCase()) {
          // Another account is signed in on this browser. Ask the vendor to
          // confirm the invited email before switching accounts.
          setWrongAccountToken(token);
          setIsValidatingToken(false);
          return;
        }

        try {
          if (window.sessionStorage.getItem('vendorInviteJustSignedIn') === token) {
            window.sessionStorage.removeItem('vendorInviteJustSignedIn');
          }
        } catch { /* ignore */ }

        // Best-effort bind of invitation → verified user. Not blocking:
        // possession of a valid, unexpired invitation token combined with a
        // matching authenticated email is enough to open the form.
        let claimData: any = null;
        try {
          const { data } = await supabase.functions.invoke('claim-vendor-invite', {
            body: { token, redirectOrigin: window.location.origin, attempt: 2 },
            headers: { Authorization: `Bearer ${session.access_token}` },
          });
          claimData = data;
          if (data?.status === 'denied') {
            setTokenError('Access Denied. This invitation belongs to a different email address.');
            setIsValidatingToken(false);
            return;
          }
        } catch (e) {
          console.warn('claim-vendor-invite bind failed (non-blocking):', e);
        }


        const claimedVendorId = (claimData as any)?.vendor_id as string | undefined;

        // Check if this invitation already has a vendor record for this user.
        // Important: do not load an unrelated old vendor row just because the
        // same email/user received a new invitation later.
        if (session) {
          let existingVendorRecord: { id: string; status: string } | null = null;

          if (claimedVendorId) {
            const { data } = await supabase
              .from('vendors')
              .select('id, status')
              .eq('id', claimedVendorId)
              .eq('user_id', session.user.id)
              .maybeSingle();
            existingVendorRecord = data as typeof existingVendorRecord;
          }

          if (!existingVendorRecord && invitation.id) {
            const { data } = await supabase
              .from('vendors')
              .select('id, status')
              .eq('invitation_id', invitation.id)
              .eq('user_id', session.user.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            existingVendorRecord = data as typeof existingVendorRecord;
          }

          if (existingVendorRecord) {
            // Editable statuses: vendor can continue/edit the same application.
            const EDITABLE = ['draft', 'returned_to_vendor', 'returned_to_buyer', 'validation_failed', 'finance_rejected', 'purchase_rejected'];
            if (EDITABLE.includes(existingVendorRecord.status as string)) {
              console.log('[Token] Editable vendor record found - allowing form editing', existingVendorRecord.status);
              setInvitationToken(token);
              setInvitationEmail(invitation.email);
              setIsTokenMode(true);
              setIsValidatingToken(false);
              return;
            }

            // User has already submitted the form - show status screen
            console.log('[Token] Existing vendor record found - showing status screen');
            setInvitationToken(token);
            setInvitationEmail(invitation.email);
            setIsTokenMode(true);
            setIsSubmitted(true);
            setVendorStatusState(existingVendorRecord.status as RegistrationStatus);
            setIsValidatingToken(false);
            return;
          }

        }

        // used_at is stamped as soon as the link is opened, so it does NOT mean
        // the form was submitted. Only show the status screen when a vendor
        // record is actually linked to this invitation (set at submission).
        if (invitation.used_at && claimedVendorId) {
          // After submission, allow unlimited access to view progress
          console.log('[Token] Form already submitted - allowing access to view progress');
          setInvitationToken(token);
          setInvitationEmail(invitation.email);
          setIsTokenMode(true);
          setIsSubmitted(true); // Show success screen instead of form

          // Fetch vendor status for the authenticated user (RLS-safe)
          let vendor: { status: string } | null = null;
          if (claimedVendorId) {
            const { data } = await supabase
              .from('vendors')
              .select('status')
              .eq('id', claimedVendorId)
              .eq('user_id', session.user.id)
              .maybeSingle();
            vendor = data as typeof vendor;
          }
          if (!vendor && invitation.id) {
            const { data } = await supabase
              .from('vendors')
              .select('status')
              .eq('invitation_id', invitation.id)
              .eq('user_id', session.user.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            vendor = data as typeof vendor;
          }

          if (vendor) {
            setVendorStatusState(vendor.status as RegistrationStatus);
          }

          setIsValidatingToken(false);
          return;
        }

        // Authenticated user — proceed. Access counting is handled server-side
        // by the dedicated RPC on the public login screen, so no client-side update.
        console.log('[Token] Authenticated access granted');

        // Token is valid - enable token mode
        setInvitationToken(token);
        setInvitationEmail(invitation.email);
        setIsTokenMode(true);
        setIsValidatingToken(false);

        // Seed Buyer Company id from the invitation immediately so Step 1 shows
        // the assigned company and the first autosave persists tenant_id.
        if (invitation.tenant_id) {
          setFormData((prev) =>
            prev.organization.buyerCompanyId === invitation.tenant_id
              ? prev
              : { ...prev, organization: { ...prev.organization, buyerCompanyId: invitation.tenant_id as string } },
          );
        }
      } catch (err) {
        console.error('Token validation error:', err);
        setTokenError('Failed to validate invitation. Please try again.');
        setIsValidatingToken(false);
      }
    };

    validateToken();
  }, [searchParams, navigate]);

  // Block navigation when in token mode
  useEffect(() => {
    if (!isTokenMode) return;


    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault();
      window.history.pushState(null, '', window.location.href);
      toast({
        title: 'Navigation Blocked',
        description: 'Please complete the registration form.',
        variant: 'default',
      });
    };

    // Block keyboard shortcuts that might allow navigation
    const handleKeyDown = (e: KeyboardEvent) => {
      // Block F5, Ctrl+R (refresh)
      if (e.key === 'F5' || (e.ctrlKey && e.key === 'r')) {
        e.preventDefault();
        toast({
          title: 'Refresh Blocked',
          description: 'Please complete the registration form. Your progress is auto-saved.',
          variant: 'default',
        });
      }
      // Block Ctrl+W (close tab)
      if (e.ctrlKey && e.key === 'w') {
        e.preventDefault();
      }
    };

    // Push initial state
    window.history.pushState(null, '', window.location.href);

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTokenMode, toast]);

  const handleValidationStateChange = (step: number) => (isValid: boolean) => {
    setStepValidationState(prev => ({ ...prev, [step]: isValid }));
  };

  const canProceedFromCurrentStep = () => {
    // International flow — no OCR gate; per-step zod validation handles it.
    if (isInternational) return true;
    // Step 1 (Document Verification) — trust the child's authoritative completion flag
    if (currentStep === 1) {
      if (!verifiedData) return false;
      // Primary source of truth: child's explicit completion status
      if (verifiedData.step1Status?.allDone) return true;
      // Defensive fallback (covers legacy snapshots without step1Status)
      const gstOk =
        verifiedData.isGstRegistered === true
          ? !!verifiedData.gst
          : verifiedData.isGstRegistered === false
            ? !!verifiedData.gstSelfDeclarationFile
            : false;
      const msmeOk = verifiedData.isMsmeRegistered === false
        ? !!verifiedData.msmeSelfDeclarationFile
        : !!verifiedData.msme;
      return gstOk && !!verifiedData.pan && msmeOk && !!verifiedData.bank;
    }
    // Steps 2–5 are presentational — Continue is always allowed; the embedded
    // form's own validation (zod) gates submission of each step.
    return true;
  };

  const getValidationMessage = () => {
    if (!isInternational && currentStep === 1 && !canProceedFromCurrentStep()) {
      return 'Complete each stage in order: GST → PAN → MSME → Bank';
    }
    return undefined;
  };

  const isFirstStep = currentStep === 1;
  const lastStepId = registrationSteps[registrationSteps.length - 1]?.id ?? 5;
  const isLastStep = currentStep === lastStepId;
  const isExistingClarification = isExistingMode && existingRecord?.status === 'clarification_pending';
  const existingClarificationFields = existingRecord?.clarification_fields ?? [];
  const currentStepClarificationKeys = currentStep === 1
    ? ['pan', 'gst', 'gstin', 'msme', 'msme_number', 'bank', 'account_number', 'ifsc_code', 'legal_name', 'trade_name']
    : currentStep === 2
      ? ['legal_name', 'trade_name']
      : currentStep === 3
        ? ['address', 'registered_address']
        : currentStep === 4
          ? ['financial', 'infrastructure', 'qhse']
          : [(registrationSteps.find((step) => step.id === currentStep) as { stepKey?: string } | undefined)?.stepKey || ''];
  const isCurrentStepEditable = !isExistingClarification || isLastStep || existingClarificationFields.some((field) => currentStepClarificationKeys.includes(field));

  useEffect(() => {
    if (existingFormData && vendorStatus && !formDataLoadedRef.current) {
      formDataLoadedRef.current = true;
      const editableStatuses = ['draft', 'validation_failed', 'finance_rejected', 'purchase_rejected', 'returned_to_vendor', 'returned_to_buyer'];
      const pendingStatuses = ['submitted', 'validation_pending', 'finance_review', 'purchase_review', 'finance_approved', 'purchase_approved', 'sap_synced'];

      if (editableStatuses.includes(vendorStatus)) {
        setFormData(existingFormData);
        setVendorStatusState(vendorStatus);
        setVendorTypeChosen(true);
        setPendingChoiceType(existingFormData.vendorType);
        // For returned_to_vendor / returned_to_buyer we want to land on the
        // Review step so the vendor/buyer can immediately see remarks +
        // resubmit after editing.
        const isReturned = vendorStatus === 'returned_to_vendor' || vendorStatus === 'returned_to_buyer';
        if (vendorStatus === 'draft' || isReturned) {
          const filledSteps: number[] = [];
          if (existingFormData.vendorType === 'international') {
            const i = existingFormData.international;
            if (i?.documents?.registrationCopyFile || i?.documents?.swiftIbanFile) filledSteps.push(1);
            if (i?.company?.companyName) filledSteps.push(2);
            if (i?.bank?.accountNumber || i?.bank?.swiftCode || i?.bank?.ibanNumber) filledSteps.push(3);
            if ((i?.classification?.materialGroupVendor?.length || 0) > 0) filledSteps.push(4);
            setCompletedSteps(filledSteps);
            const allSteps = [1, 2, 3, 4, 5];
            const nextStep = filledSteps.length > 0 ? Math.min(...allSteps.filter(s => !filledSteps.includes(s))) : 1;
            setCurrentStep(isReturned ? 5 : (nextStep || 5));
          } else {
            // Step 1 = doc verification — restore whatever was already captured.
            // Each KYC block is rebuilt independently so partial progress
            // (e.g. only GST done) comes back verified without re-running OCR.
            let step1Seed: VerifiedDocumentData | undefined = undefined;
            const st = existingFormData.statutory;
            const bk = existingFormData.bank;
            const hasAnyKyc = !!(st?.gstin || st?.pan || st?.msmeNumber || bk?.accountNumber
              || st?.gstCertificateFile || st?.panCardFile || st?.msmeCertificateFile || bk?.cancelledChequeFile
              || st?.isGstRegistered === false || st?.isMsmeRegistered === false
              || existingFormData.kycClearSections?.length);
            if (hasAnyKyc) {
              step1Seed = {
                clearedKycSections: existingFormData.kycClearSections || [],
                kycFailureMessages: existingFormData.kycFailureMessages || {},
                isGstRegistered: existingFormData.statutory?.isGstRegistered ?? (existingFormData.statutory?.gstin ? true : null),
                isMsmeRegistered: existingFormData.statutory?.isMsmeRegistered ?? (existingFormData.statutory?.msmeNumber ? true : null),
                pan: existingFormData.statutory?.pan
                  ? {
                      number: existingFormData.statutory.pan,
                      holderName: existingFormData.statutory?.panHolderName || existingFormData.organization?.legalName || '',
                      apiName: existingFormData.statutory?.panHolderName || existingFormData.organization?.legalName || '',
                      nameMatchScore: 100,
                    }
                  : undefined,
                panStatus: existingFormData.statutory.panStatus ?? null,
                panAadhaarLinked: existingFormData.statutory.panAadhaarLinked ?? null,
                panComprehensiveVerifiedAt: existingFormData.statutory.panComprehensiveVerifiedAt ?? null,
                panCardFile: existingFormData.statutory?.panCardFile ?? null,
                gst: existingFormData.statutory?.gstin
                  ? {
                      gstin: existingFormData.statutory.gstin,
                      legalName: existingFormData.organization?.legalName || '',
                      tradeName: existingFormData.organization?.tradeName || '',
                      apiName: existingFormData.organization?.legalName || '',
                      nameMatchScore: 100,
                      constitutionOfBusiness: existingFormData.statutory?.gstConstitutionOfBusiness || '',
                      principalPlaceOfBusiness: existingFormData.statutory?.gstPrincipalPlaceOfBusiness || '',
                      additionalPlaces: existingFormData.statutory?.gstAdditionalPlaces || [],
                      registrationDate: existingFormData.statutory?.gstRegistrationDate || '',
                      status: existingFormData.statutory?.gstStatus || '',
                      taxpayerType: existingFormData.statutory?.gstTaxpayerType || '',
                      businessNature: existingFormData.statutory?.gstBusinessNature || [],
                      jurisdictionCentre: existingFormData.statutory?.gstJurisdictionCentre || '',
                      jurisdictionState: existingFormData.statutory?.gstJurisdictionState || '',
                      filing_status: existingFormData.statutory?.gstFilingStatus || [],
                    }
                  : undefined,
                gstCertificateFile: existingFormData.statutory?.gstCertificateFile ?? null,
                gstSelfDeclarationFile: existingFormData.statutory?.gstSelfDeclarationFile ?? null,
                gstDeclarationReason: existingFormData.statutory?.gstDeclarationReason || '',
                manualLegalName: existingFormData.statutory?.isGstRegistered === false ? (existingFormData.organization?.legalName || '') : '',
                manualAddress: existingFormData.statutory?.isGstRegistered === false ? {
                  address: existingFormData.address?.registeredAddress || '',
                  city: existingFormData.address?.registeredCity || '',
                  state: existingFormData.address?.registeredState || '',
                  pincode: existingFormData.address?.registeredPincode || '',
                } : undefined,
                msme: existingFormData.statutory?.msmeNumber ? { udyamNumber: existingFormData.statutory.msmeNumber, enterpriseName: existingFormData.statutory?.msmeEnterpriseName || existingFormData.organization?.legalName || '', enterpriseType: existingFormData.statutory?.msmeCategory ? (existingFormData.statutory.msmeCategory.charAt(0).toUpperCase() + existingFormData.statutory.msmeCategory.slice(1)) : undefined, majorActivity: existingFormData.statutory?.msmeMajorActivity || undefined, classificationYear: existingFormData.statutory?.msmeClassificationYear || undefined } : undefined,
                msmeCertificateFile: existingFormData.statutory?.msmeCertificateFile ?? null,
                msmeSelfDeclarationFile: existingFormData.statutory?.msmeSelfDeclarationFile ?? null,
                msmeDeclarationReason: existingFormData.statutory?.msmeDeclarationReason || '',
                bank: existingFormData.bank?.accountNumber
                  ? {
                      accountNumber: existingFormData.bank.accountNumber,
                      ifsc: existingFormData.bank.ifscCode || '',
                      bankName: existingFormData.bank.bankName || '',
                      branchName: existingFormData.bank.branchName || '',
                      accountHolderName: existingFormData.bank.accountHolderName || '',
                      accountType: existingFormData.bank.accountType || 'current',
                      bankAddress: existingFormData.bank.bankAddress || '',
                    }
                  : undefined,
                cancelledChequeFile: existingFormData.bank?.cancelledChequeFile ?? null,
                bank2: existingFormData.bank?.secondary?.enabled && existingFormData.bank.secondary?.accountNumber
                  ? {
                      accountNumber: existingFormData.bank.secondary.accountNumber,
                      ifsc: existingFormData.bank.secondary.ifscCode || '',
                      bankName: existingFormData.bank.secondary.bankName || '',
                      branchName: existingFormData.bank.secondary.branchName || '',
                      accountHolderName: existingFormData.bank.secondary.accountHolderName || '',
                      accountType: existingFormData.bank.secondary.accountType || 'current',
                      bankAddress: existingFormData.bank.secondary.bankAddress || '',
                    }
                  : undefined,
                cancelledChequeFile2: existingFormData.bank?.secondary?.cancelledChequeFile ?? null,
              } as any;
              setVerifiedData(step1Seed);
            }
            // True completeness — mandatory fields only (matches per-step zod).
            // Presence-based checks used to skip Address/Contact when their
            // fields were auto-seeded from GST OCR / organization data.
            // Only mark a step complete if every previous step is also complete —
            // prevents e.g. step 5 showing a tick while step 2/3/4 are still blank.
            const filled: number[] = [];
            for (const s of [1, 2, 3, 4]) {
              if (!isDomesticStepComplete(s, existingFormData, step1Seed)) break;
              filled.push(s);
            }
            setCompletedSteps(filled);
            const reviewId = 5 + customSteps.length;
            // For returned_to_vendor mark all completed and jump to Review
            if (isReturned) {
              setCompletedSteps([1, 2, 3, 4]);
              setIsEditMode(true);
              setCurrentStep(reviewId);
            } else {
              const firstMissing = [1, 2, 3, 4].find(s => !filled.includes(s));
              setCurrentStep(firstMissing ?? reviewId);
            }


          }
        } else {
          setIsSubmitted(true);
          setIsEditMode(false);
        }
      } else if (pendingStatuses.includes(vendorStatus)) {
        setFormData(existingFormData);
        setVendorStatusState(vendorStatus);
        setIsSubmitted(true);
      }
    }
  }, [existingFormData, vendorStatus]);


  useEffect(() => {
    if (!vendorId || isExistingMode) return;
    const channel = supabase.channel(`vendor-status-${vendorId}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'vendors', filter: `id=eq.${vendorId}` }, (payload) => {
      setVendorStatusState(payload.new.status as RegistrationStatus);
    }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [vendorId]);

  // -------- Auto-save (debounced) --------
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveState>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedHashRef = useRef<string>('');
  const isFirstAutoSaveRef = useRef(true);

  useEffect(() => {
    // Skip while loading / submitted / token still validating
    if (isLoadingVendor || isValidatingToken || isSubmitted) return;
    // Wait until existing vendor data (if any) has been hydrated into formData before autosaving.
    // Prevents empty/partial form state from overwriting saved DB values on refresh.
    if ((vendorId || existingFormData) && !formDataLoadedRef.current) return;
    // Need at least an invitation token (vendor will be created on first save) or an existing vendorId
    if (!invitationToken && !vendorId) return;

    // Skip the very first run after mount so we don't save unchanged loaded data
    if (isFirstAutoSaveRef.current) {
      isFirstAutoSaveRef.current = false;
      lastSavedHashRef.current = JSON.stringify(formData);
      return;
    }

    const hash = JSON.stringify({ formData, customFieldValues });
    if (hash === lastSavedHashRef.current) return;

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        setAutoSaveState('saving');
        await saveVendor({ ...formData, customFieldValues });
        lastSavedHashRef.current = hash;
        setLastSavedAt(new Date());
        setAutoSaveState('saved');
      } catch (err) {
        console.warn('Auto-save failed:', err);
        setAutoSaveState('error');
      }
    }, 2500);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [formData, customFieldValues, invitationToken, vendorId, isLoadingVendor, isValidatingToken, isSubmitted, saveVendor, existingFormData]);

  // Warn on refresh / tab-close if there are unsaved changes.
  // Compares the current formData hash to the last auto-saved hash — silent
  // when everything is saved, when the form is submitted, or when the user
  // is still on the Vendor Type selector.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isSubmitted || !vendorTypeChosen) return;
      const currentHash = JSON.stringify(formData);
      const dirty =
        autoSaveState === 'saving' ||
        (lastSavedHashRef.current !== '' && lastSavedHashRef.current !== currentHash);
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [formData, autoSaveState, isSubmitted, vendorTypeChosen]);



  const handleStartEdit = () => { setIsEditMode(true); setIsSubmitted(false); setCurrentStep(1); setCompletedSteps([1, 2, 3, 4, 5]); };

  // Pure helper — merges Step-1 verified data into a form snapshot.
  // Used by both live stage updates and Save Draft so they always agree.
  // RULE: vendor-typed values always win. OCR only fills fields the vendor
  // has left blank. We treat "" / null / undefined as blank.
  const mergeVerifiedDataIntoForm = (prev: VendorFormData, data: VerifiedDocumentData): VendorFormData => {
    // Fill-only-if-empty: vendor edits in later steps win over Stage-1 OCR.
    const fill = <T,>(p: T, n: T | undefined | null): T =>
      (p !== undefined && p !== null && p !== '') ? p : ((n ?? p) as T);
    // Latest-verified wins: Stage-1 verified value (whether OCR or manual
    // entry) overrides the previously stored value. Used for fields where
    // the document/registry is the authoritative source so that re-verifying
    // a document never leaves stale data in the form / vendor record / DMS.
    const overwrite = <T,>(p: T, n: T | undefined | null): T =>
      (n !== undefined && n !== null && (n as unknown) !== '') ? (n as T) : p;

    const gstYes = data.isGstRegistered === true;
    // Legal / Trade name precedence: GST registry name (when GST=Yes) →
    // PAN Holder name (when GST is not registered / not yet verified) →
    // manual entry fallback. These are the ONLY sources; the vendor cannot
    // override them from the Organization step (fields are read-only there).
    const panHolderName = data.pan?.apiName || data.pan?.holderName || '';
    const ocrLegalName = gstYes
      ? (data.gst?.apiName || data.gst?.legalName || panHolderName || '')
      : (panHolderName || data.manualLegalName || '');
    const ocrTradeName = gstYes
      ? (data.gst?.tradeName || '')
      : (panHolderName || '');
    const principalPlace = data.gst?.principalPlaceOfBusiness || data.gst?.address || '';
    // Address parts extracted from the GST registry (when GST=yes) or the
    // MSME / manual address fallback. When GST changes we OVERWRITE the
    // Address step fields so no stale value from a previous GST persists.
    const gstAddrParts = data.gst?.addressParts;
    const msmeAddrParts = data.msme?.addressParts;
    const addrLineFromDoc =
      (gstYes ? principalPlace : data.manualAddress?.address) ||
      msmeAddrParts?.address ||
      '';
    const cityFromDoc =
      (gstYes ? gstAddrParts?.city : data.manualAddress?.city) ||
      msmeAddrParts?.city ||
      '';
    const stateFromDoc = normalizeRegisteredState(
      (gstYes ? (gstAddrParts?.state || data.gst?.jurisdictionState) : data.manualAddress?.state) ||
      msmeAddrParts?.state ||
      '');
    const pinFromDoc =
      (gstYes ? gstAddrParts?.pincode : data.manualAddress?.pincode) ||
      msmeAddrParts?.pincode ||
      '';

    // Only carry the secondary bank into form state when the vendor has
    // already opted-in OR the verified payload itself carries a bank2 (which
    // only happens after the vendor enabled it in Step 1).
    const wantsSecondary = prev.bank.secondary?.enabled === true || !!data.bank2;

    const cleared = new Set(data.clearedKycSections || []);
    const next: VendorFormData = {
      ...prev,
      kycClearSections: data.clearedKycSections || [],
      kycFailureMessages: data.kycFailureMessages || {},
      organization: {
        ...prev.organization,
        // Seed blank profile fields during first registration. Replacing a KYC
        // document never overwrites a completed Organization tab.
        legalName: fill(prev.organization.legalName, ocrLegalName),
        tradeName: fill(prev.organization.tradeName, ocrTradeName),
        state: fill(prev.organization.state, stateFromDoc),
      },

      address: {
        ...prev.address,
        // Seed blanks only; preserve the completed Address tab on GST replace.
        registeredAddress: fill(prev.address.registeredAddress, gstYes ? addrLineFromDoc : ''),
        registeredCity: fill(prev.address.registeredCity, gstYes ? cityFromDoc : ''),
        registeredState: fill(prev.address.registeredState, gstYes ? stateFromDoc : ''),
        registeredPincode: fill(prev.address.registeredPincode, gstYes ? pinFromDoc : ''),
      },

      contact: {
        ...prev.contact,
        // PAN holder name is a reasonable seed for the primary CEO contact;
        // never override a name the vendor has already typed.
        ceoName: fill(prev.contact.ceoName, data.pan?.holderName),
      },
      statutory: {
        ...prev.statutory,
        isGstRegistered: data.isGstRegistered ?? prev.statutory.isGstRegistered,
        gstDeclarationReason: fill(prev.statutory.gstDeclarationReason, data.gstDeclarationReason),
        gstSelfDeclarationFile: data.gstSelfDeclarationFile ?? prev.statutory.gstSelfDeclarationFile,
        // Stage-1 verified values — always reflect the latest verification so
        // DMS / approval / downstream validators never see stale OCR data
        // after the vendor re-verifies (whether by re-upload or manual entry).
        gstin: overwrite(prev.statutory.gstin, data.gst?.gstin),
        gstConstitutionOfBusiness: overwrite(prev.statutory.gstConstitutionOfBusiness, data.gst?.constitutionOfBusiness),
        gstPrincipalPlaceOfBusiness: overwrite(prev.statutory.gstPrincipalPlaceOfBusiness, principalPlace),
        gstAdditionalPlaces: (Array.isArray(data.gst?.additionalPlaces) && data.gst?.additionalPlaces.length > 0)
          ? data.gst.additionalPlaces
          : prev.statutory.gstAdditionalPlaces,
        gstRegistrationDate: overwrite(prev.statutory.gstRegistrationDate, data.gst?.registrationDate),
        gstStatus: overwrite(prev.statutory.gstStatus, data.gst?.status),
        gstTaxpayerType: overwrite(prev.statutory.gstTaxpayerType, data.gst?.taxpayerType),
        gstBusinessNature: (Array.isArray(data.gst?.businessNature) && data.gst?.businessNature.length > 0)
          ? data.gst.businessNature
          : prev.statutory.gstBusinessNature,
        gstJurisdictionCentre: overwrite(prev.statutory.gstJurisdictionCentre, data.gst?.jurisdictionCentre),
        gstJurisdictionState: overwrite(prev.statutory.gstJurisdictionState, data.gst?.jurisdictionState),
        gstFilingStatus: Array.isArray(data.gst?.filing_status) && data.gst?.filing_status.length > 0
          ? data.gst.filing_status
          : prev.statutory.gstFilingStatus,
        pan: overwrite(prev.statutory.pan, data.pan?.number),
        panHolderName: (data.pan?.apiName || data.pan?.holderName) ?? prev.statutory.panHolderName ?? null,
        panStatus: (data as any).panStatus ?? prev.statutory.panStatus ?? null,
        panAadhaarLinked: (data as any).panAadhaarLinked ?? prev.statutory.panAadhaarLinked ?? null,
        panComprehensiveVerifiedAt: (data as any).panComprehensiveVerifiedAt ?? prev.statutory.panComprehensiveVerifiedAt ?? null,
        isMsmeRegistered: data.isMsmeRegistered ?? prev.statutory.isMsmeRegistered,
        msmeNumber: overwrite(prev.statutory.msmeNumber, data.msme?.udyamNumber),
        msmeCategory: ((): StatutoryDetails['msmeCategory'] => {
          const t = (data.msme?.enterpriseType || '').toLowerCase();
          if (t === 'micro' || t === 'small' || t === 'medium') return t;
          return prev.statutory.msmeCategory;
        })(),
        msmeEnterpriseName: overwrite(prev.statutory.msmeEnterpriseName, data.msme?.enterpriseName),
        msmeMajorActivity: overwrite(prev.statutory.msmeMajorActivity, data.msme?.majorActivity),
        msmeClassificationYear: overwrite(prev.statutory.msmeClassificationYear, data.msme?.classificationYear),
        // Carry the actual uploaded files into the form so draft saves include them
        gstCertificateFile: data.gstCertificateFile ?? prev.statutory.gstCertificateFile,
        panCardFile: data.panCardFile ?? prev.statutory.panCardFile,
        msmeCertificateFile: data.msmeCertificateFile ?? prev.statutory.msmeCertificateFile,
        msmeSelfDeclarationFile: (data as any).msmeSelfDeclarationFile ?? prev.statutory.msmeSelfDeclarationFile ?? null,
        msmeDeclarationReason: fill(prev.statutory.msmeDeclarationReason ?? '', (data as any).msmeDeclarationReason),
      },
      bank: {
        ...prev.bank,
        // Same latest-verified semantics for bank fields — re-running penny
        // drop with corrected account/IFSC must update the form, vendor row,
        // and any downstream SAP / DMS payload.
        accountNumber: overwrite(prev.bank.accountNumber, data.bank?.accountNumber),
        confirmAccountNumber: overwrite(prev.bank.confirmAccountNumber, data.bank?.accountNumber),
        ifscCode: overwrite(prev.bank.ifscCode, data.bank?.ifsc),
        bankName: overwrite(prev.bank.bankName, data.bank?.bankName),
        branchName: overwrite(prev.bank.branchName, data.bank?.branchName),
        accountType: (prev.bank.accountType || (data.bank?.accountType as BankDetails['accountType']) || 'current') as BankDetails['accountType'],
        bankAddress: fill(prev.bank.bankAddress, data.bank?.bankAddress),
        accountHolderName: overwrite(prev.bank.accountHolderName ?? '', data.bank?.accountHolderName),
        cancelledChequeFile: data.cancelledChequeFile ?? prev.bank.cancelledChequeFile,
        secondary: wantsSecondary
          ? {
              enabled: true,
              accountNumber: overwrite(prev.bank.secondary?.accountNumber ?? '', data.bank2?.accountNumber),
              ifscCode: overwrite(prev.bank.secondary?.ifscCode ?? '', data.bank2?.ifsc),
              bankName: overwrite(prev.bank.secondary?.bankName ?? '', data.bank2?.bankName),
              branchName: overwrite(prev.bank.secondary?.branchName ?? '', data.bank2?.branchName),
              accountHolderName: overwrite(prev.bank.secondary?.accountHolderName ?? '', data.bank2?.accountHolderName),
              accountType: ((prev.bank.secondary?.accountType) || (data.bank2?.accountType as BankDetails['accountType']) || 'current') as BankDetails['accountType'],
              bankAddress: fill(prev.bank.secondary?.bankAddress ?? '', data.bank2?.bankAddress),
              micrCode: prev.bank.secondary?.micrCode || '',
              cancelledChequeFile: data.cancelledChequeFile2 ?? prev.bank.secondary?.cancelledChequeFile ?? null,
            }
          : prev.bank.secondary,
      },
    };

    // `clearedKycSections` is reserved for a first verification failure where
    // no accepted snapshot exists. Replacement failures carry only a failure
    // message, so the saved values and files remain visible across reloads.
    if (cleared.has('gst')) {
      next.statutory = {
        ...next.statutory,
        gstin: '', gstConstitutionOfBusiness: '', gstPrincipalPlaceOfBusiness: '',
        gstAdditionalPlaces: [], gstRegistrationDate: '', gstStatus: '', gstTaxpayerType: '',
        gstBusinessNature: [], gstJurisdictionCentre: '', gstJurisdictionState: '',
        gstFilingStatus: [], gstDeclarationReason: '', gstCertificateFile: null,
        gstSelfDeclarationFile: null,
      };
    }
    if (cleared.has('pan')) {
      next.statutory = {
        ...next.statutory,
        pan: '', panHolderName: null, panStatus: null, panAadhaarLinked: null,
        panComprehensiveVerifiedAt: null, panCardFile: null,
      };
    }
    if (cleared.has('msme')) {
      next.statutory = {
        ...next.statutory,
        msmeNumber: '', msmeCategory: '', msmeEnterpriseName: '', msmeMajorActivity: '', msmeClassificationYear: '',
        msmeDeclarationReason: '', msmeCertificateFile: null, msmeSelfDeclarationFile: null,
      };
    }
    if (cleared.has('bank')) {
      next.bank = {
        ...next.bank,
        bankName: '', branchName: '', accountNumber: '', confirmAccountNumber: '',
        ifscCode: '', micrCode: '', bankAddress: '', accountHolderName: '',
        cancelledChequeFile: null, secondary: undefined,
      };
    }
    return next;
  };




  // Holds the most recent Step-1 snapshot from the child, even if React hasn't
  // flushed setState yet — used by Save Draft to avoid stale renders.
  const latestStep1DataRef = useRef<VerifiedDocumentData | null>(null);

  const handleDocStageChange = (data: VerifiedDocumentData) => {
    latestStep1DataRef.current = data;
    setVerifiedData(data);
    // Detect GST-identity changes so child step forms can force-reset.
    const nextIdentity = `${data.isGstRegistered ? 'Y' : 'N'}|${(data.gst?.gstin || '').toUpperCase()}|${data.manualLegalName || ''}|${data.manualAddress?.address || ''}`;
    if (gstIdentityRef.current && gstIdentityRef.current !== nextIdentity) {
      setGstResetKey((k) => k + 1);
    }
    gstIdentityRef.current = nextIdentity;
    setFormData((prev) => {
      const next = mergeVerifiedDataIntoForm(prev, data);
      // Avoid no-op updates that would re-trigger autosave
      const prevKey = JSON.stringify({
        o: prev.organization,
        a: prev.address,
        s: prev.statutory,
        b: prev.bank,
        clear: prev.kycClearSections,
        failures: prev.kycFailureMessages,
      });
      const nextKey = JSON.stringify({
        o: next.organization,
        a: next.address,
        s: next.statutory,
        b: next.bank,
        clear: next.kycClearSections,
        failures: next.kycFailureMessages,
      });
      return prevKey === nextKey ? prev : next;
    });
  };

  const handleDocVerificationComplete = (data: VerifiedDocumentData) => {
    latestStep1DataRef.current = data;
    setVerifiedData(data);
    setFormData((prev) => mergeVerifiedDataIntoForm(prev, data));
    if (!completedSteps.includes(1)) setCompletedSteps((prev) => [...prev, 1]);
    setCurrentStep(2);
  };


  const handleStepComplete = (step: number, data: unknown) => {
    // step is the new step number; map to form key
    const stepKeys: Record<number, keyof VendorFormData> = {
      3: 'address',
    };
    const key = stepKeys[step];
    if (key) setFormData((prev) => ({ ...prev, [key]: data }));
    if (!completedSteps.includes(step)) setCompletedSteps((prev) => [...prev, step]);
    setCurrentStep(step + 1);
  };

  // Step 2 emits both organization + statutory (statutory & memberships moved here)
  const handleOrganizationComplete = (data: { organization: OrganizationDetails; statutory: StatutoryDetails }) => {
    setFormData((prev) => ({ ...prev, organization: data.organization, statutory: data.statutory }));
    if (!completedSteps.includes(2)) setCompletedSteps((prev) => [...prev, 2]);
    setCurrentStep(3);
  };

  const handleFinancialInfraComplete = (data: { financial: FinancialDetails; infrastructure: InfrastructureDetails; qhse: QHSEDetails }) => {
    setFormData((prev) => ({
      ...prev,
      financial: data.financial,
      infrastructure: data.infrastructure,
      qhse: data.qhse,
    }));
    if (!completedSteps.includes(4)) setCompletedSteps((prev) => [...prev, 4]);
    setCurrentStep(5);
  };

  const handleBack = () => setCurrentStep((prev) => Math.max(1, prev - 1));
  const handleStepClick = (step: number) => {
    // Free navigation backward; forward only if all preceding steps are complete.
    if (step <= currentStep) { setCurrentStep(step); return; }
    if (isInternational) {
      if (completedSteps.includes(step)) setCurrentStep(step);
      return;
    }
    const allPrevComplete = Array.from({ length: step - 1 }, (_, i) => i + 1)
      .every((s) => isDomesticStepComplete(s, formData, verifiedData));
    if (allPrevComplete) setCurrentStep(step);
  };
  const [pendingDocTab, setPendingDocTab] = useState<'gst' | 'pan' | 'msme' | 'bank' | undefined>(undefined);
  const handleEditStep = (step: number, tab?: 'gst' | 'pan' | 'msme' | 'bank') => {
    if (step === 1 && tab) setPendingDocTab(tab);
    setCurrentStep(step);
  };

  // ----- Vendor type switching -----


  const purgeVendorArtifacts = async (vId: string) => {
    try {
      // List & delete all files under the vendor's storage folder
      const { data: folders } = await supabase.storage.from('vendor-documents').list(vId);
      if (folders && folders.length) {
        const allPaths: string[] = [];
        for (const entry of folders) {
          const { data: files } = await supabase.storage.from('vendor-documents').list(`${vId}/${entry.name}`);
          if (files) {
            for (const f of files) allPaths.push(`${vId}/${entry.name}/${f.name}`);
          }
        }
        if (allPaths.length) {
          await supabase.storage.from('vendor-documents').remove(allPaths);
        }
      }
      await supabase.from('vendor_documents').delete().eq('vendor_id', vId);
      await supabase.from('vendor_validations').delete().eq('vendor_id', vId);
    } catch (err) {
      console.error('purgeVendorArtifacts failed', err);
    }
  };

  const applyVendorTypeSwitch = async (next: VendorOriginType) => {
    // Cancel any pending auto-save so it cannot re-persist stale data
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setAutoSaveState('idle');

    const cleared: VendorFormData = {
      vendorType: next,
      ...EMPTY_DOMESTIC_SLICES,
      international: EMPTY_INTERNATIONAL_DATA,
      declaration: { selfDeclared: false, termsAccepted: false },
    };
    setFormData(cleared);
    setCompletedSteps([]);
    setCurrentStep(1);
    setVerifiedData(undefined);
    setCustomFieldValues({});
    setPendingChoiceType(next);
    latestStep1DataRef.current = null;
    setResetNonce((n) => n + 1);

    if (vendorId) {
      if (!isExistingMode) await purgeVendorArtifacts(vendorId);
      // Persist cleared payload so the draft row matches the UI
      try {
        await saveVendor(cleared);
      } catch (err) {
        console.error('Failed to persist cleared vendor draft', err);
      }
    }

    toast({
      title: `Switched to ${next === 'international' ? 'International' : 'Domestic'}`,
      description: 'Previous data has been cleared.',
    });
  };

  const handleVendorTypeChange = (next: VendorOriginType) => {
    void applyVendorTypeSwitch(next);
  };

  const handleBackToTypeSelector = async () => {
    await applyVendorTypeSwitch(formData.vendorType);
    setVendorTypeChosen(false);
  };

  const confirmBackToTypeSelector = async () => {
    setIsClearingForBack(true);
    try {
      await handleBackToTypeSelector();
    } finally {
      setIsClearingForBack(false);
      setShowTypeBackConfirm(false);
    }
  };



  // ----- International step setters -----
  const setIntlSlice = <K extends keyof InternationalData>(key: K, value: InternationalData[K]) => {
    setFormData((prev) => ({
      ...prev,
      international: { ...(prev.international ?? EMPTY_INTERNATIONAL_DATA), [key]: value },
    }));
  };

  const handleIntlDocsContinue = () => {
    if (!completedSteps.includes(1)) setCompletedSteps((p) => [...p, 1]);
    setCurrentStep(2);
  };
  const handleIntlCompanyComplete = (d: InternationalCompanyDetails) => {
    setIntlSlice('company', d);
    if (!completedSteps.includes(2)) setCompletedSteps((p) => [...p, 2]);
    setCurrentStep(3);
  };
  const handleIntlBankComplete = (d: InternationalBankDetails) => {
    setIntlSlice('bank', d);
    if (!completedSteps.includes(3)) setCompletedSteps((p) => [...p, 3]);
    setCurrentStep(4);
  };
  const handleIntlClassificationComplete = (d: InternationalClassification) => {
    setIntlSlice('classification', d);
    if (!completedSteps.includes(4)) setCompletedSteps((p) => [...p, 4]);
    setCurrentStep(5);
  };


  const handleSaveAsDraft = async () => {
    try {
      setAutoSaveState('saving');
      // On Step 1, build payload from the freshest lifted snapshot so we don't
      // miss the user's latest OCR edit / verification (state may not have flushed yet).
      const base =
        currentStep === 1 && latestStep1DataRef.current
          ? mergeVerifiedDataIntoForm(formData, latestStep1DataRef.current)
          : formData;
      // Custom (admin-defined) tabs live in separate state — persist them too.
      const payload = { ...base, customFieldValues };
      await saveVendor(payload);
      lastSavedHashRef.current = JSON.stringify(payload);
      setLastSavedAt(new Date());
      setAutoSaveState('saved');
      toast({ title: 'Draft Saved', description: 'Your progress has been saved.' });
    } catch (error) {
      setAutoSaveState('error');
      toast({ title: 'Save Failed', description: error instanceof Error ? error.message : 'An error occurred', variant: 'destructive' });
    }
  };

  const handleCancel = () => {
    if (isTokenMode) {
      toast({
        title: 'Cannot Cancel',
        description: 'Please complete the registration or close this window.',
        variant: 'default'
      });
      return;
    }
    toast({ title: 'Registration Cancelled' });
    navigate(isExistingOnBehalf ? '/admin/invitations?process=existing' : '/');
  };

  const openSubmitComment = () => setSubmitCommentOpen(true);

  const handleSubmit = async () => {
    setSubmitCommentOpen(false);
    // Pre-submit gating — bounce user back to the first tab with missing
    // mandatory fields so they can see the inline errors immediately.
    if (!isInternational) {
      const firstMissing = [1, 2, 3, 4].find(s => !isDomesticStepComplete(s, formData, verifiedData));
      if (firstMissing) {
        const title = registrationSteps.find(s => s.id === firstMissing)?.title || `Step ${firstMissing}`;
        toast({
          title: 'Please complete required fields',
          description: `${title} is incomplete. Fill the highlighted fields and try again.`,
          variant: 'destructive',
        });
        setCurrentStep(firstMissing);
        return;
      }
    }
    try {
      const submitPayload = { ...formData, customFieldValues, vendorSubmitComments: submitComment } as VendorFormData;
      const vendor = isEditMode && vendorId
        ? await resubmitVendor(submitPayload)
        : await submitVendor(submitPayload);

      setSubmittedReferenceNumber((vendor as any)?.reference_number ?? null);

      // Mark invitation as used via SECURITY DEFINER RPC (RLS-safe)
      if (invitationToken && !isExistingMode) {
        const { error: claimErr } = await supabase.rpc('claim_invitation', {
          _token: invitationToken,
          _vendor_id: vendor.id,
        });
        if (claimErr) {
          console.warn('claim_invitation failed (non-blocking):', claimErr);
        }
      }

      const notify = (vendor as any)?._notify ?? null;
      const inviter = notify?.inviter ?? null;
      const vendorIdentity = notify?.vendorIdentity ?? null;
      const notifyOk = isExistingMode ? true : !!notify && notify?.success !== false;
      const errorMessage = isExistingMode ? null : notify?.error ?? (notify?.skipped ? `Notification skipped: ${notify.skipped}` : null);

      // Defer success-screen transition until the user closes the dialog,
      // so the popup is shown before the form is replaced.
      // Defer success-screen transition until the user closes the dialog,
      // so the popup is shown before the form is replaced.
      setPendingPostSubmit(true);
      setPendingPostSubmitStatus(((vendor as any)?.status as RegistrationStatus) ?? 'scm_manager_review');
      setSubmissionSuccess({
        open: true,
        inviter,
        status: notifyOk ? 'success' : 'failure',
        vendorIdentity: isExistingMode ? {
          vendorName: existingVendorName,
          vendorEmail: existingInvitation?.email,
          vendorRef: (vendor as any)?.reference_number ?? undefined,
          existingVendorRef: (vendor as any)?.existing_vendor_ref_number ?? undefined,
          sapVendorCode: existingVendorCode,
        } : vendorIdentity,
        errorMessage,
      });
    } catch (error) {
      const err = error as { message?: string; details?: string; hint?: string; code?: string } | null;
      const description =
        err?.message ||
        err?.details ||
        err?.hint ||
        (err?.code ? `Database error (${err.code})` : '') ||
        (typeof error === 'string' ? error : '') ||
        'An unexpected error occurred. Please check your data and try again.';
      console.error('[VendorRegistration] Submit failed:', error);
      toast({ title: 'Submission Failed', description, variant: 'destructive' });
    }
  };

  const handleSubmissionDialogClose = () => {
    setSubmissionSuccess((s) => ({ ...s, open: false }));
    if (pendingPostSubmit) {
      setIsSubmitted(true);
      setIsEditMode(false);
      setVendorStatusState(pendingPostSubmitStatus ?? 'scm_manager_review');
      setPendingPostSubmit(false);
      setPendingPostSubmitStatus(null);
    }
  };

  // Step 1 is rendered persistently (see JSX below) so its internal KYC
  // state (MSME tab manual entry, picked files, OCR previews, etc.) is
  // preserved when the user navigates to another step and returns.
  const renderStep = () => {
    // International flow
    if (isInternational) {
      const intl = formData.international ?? EMPTY_INTERNATIONAL_DATA;
      if (currentStep === lastStepId) {
        return <ReviewStep data={formData} onSubmit={openSubmitComment} onBack={handleBack} onEditStep={handleEditStep} onDeclarationChange={(d) => setFormData(prev => ({ ...prev, declaration: d }))} />;
      }
      switch (currentStep) {
        case 1:
          return null; // rendered persistently outside renderStep
        case 2:
          return <IntlCompanyDetailsStep tenantId={tenantId} data={intl.company} onSubmit={handleIntlCompanyComplete} onLiveUpdate={(d) => setIntlSlice('company', d)} />;
        case 3:
          return <IntlBankDetailsStep data={intl.bank} onSubmit={handleIntlBankComplete} onLiveUpdate={(d) => setIntlSlice('bank', d)} />;
        case 4:
          return <IntlClassificationStep data={intl.classification} onSubmit={handleIntlClassificationComplete} onLiveUpdate={(d) => setIntlSlice('classification', d)} />;
      }
      return null;
    }
    // Built-in domestic steps 1..4
    switch (currentStep) {
      case 1:
        return null; // rendered persistently outside renderStep
      case 2:
        return <OrganizationStep resetKey={gstResetKey} tenantId={tenantId} data={formData.organization} statutoryData={formData.statutory} vendorId={isExistingMode ? undefined : vendorId || undefined} showClassification={isOnBehalfMode} onNext={handleOrganizationComplete} onLiveUpdate={(d) => setFormData((prev) => ({ ...prev, organization: d.organization, statutory: d.statutory }))} />;
      case 3:
        return <AddressStep resetKey={gstResetKey} tenantId={tenantId} data={formData.address} onNext={(data) => handleStepComplete(3, data)} onBack={handleBack} />;
      case 4:
        return (
          <FinancialInfrastructureStep
            tenantId={tenantId}
            financialData={formData.financial}
            infrastructureData={formData.infrastructure}
            qhseData={formData.qhse}
            onNext={handleFinancialInfraComplete}
            onLiveUpdate={(data) => setFormData((prev) => ({
              ...prev,
              financial: data.financial,
              infrastructure: data.infrastructure,
              qhse: data.qhse,
            }))}
            onBack={handleBack}
          />
        );
    }
    // Last step is always Review
    if (currentStep === lastStepId) {
      return <ReviewStep data={formData} onSubmit={openSubmitComment} onBack={handleBack} onEditStep={handleEditStep} onDeclarationChange={(d) => setFormData(prev => ({ ...prev, declaration: d }))} />;
    }
    // Anything in between is an admin-defined custom tab (ids 5..N-1)
    const customIdx = currentStep - 5;
    const customStep = customSteps[customIdx];
    if (customStep) {
      const fields = fieldsByStep[customStep.step_key] || [];
      return (
        <DynamicStep
          stepKey={customStep.step_key}
          fields={fields}
          values={customFieldValues[customStep.step_key] || {}}
          onChange={(next) => setCustomFieldValues((prev) => ({ ...prev, [customStep.step_key]: next }))}
        />
      );
    }
    return null;
  };

  const renderExistingVendorIdentity = () => {
    if (!isExistingMode) return null;
    return (
      <section aria-label="Existing Vendor Details" className="mb-4 rounded-lg border bg-muted/20 p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Existing Vendor Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="existing-vendor-code">Existing Vendor Code</Label>
            <Input id="existing-vendor-code" value={existingVendorCode} readOnly aria-readonly="true" className="bg-muted" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="existing-vendor-name">Existing Vendor Name</Label>
            <Input id="existing-vendor-name" value={existingVendorName} readOnly aria-readonly="true" className="bg-muted" />
          </div>
        </div>
      </section>
    );
  };


  if (!isAuthReady || isLoadingVendor || isValidatingToken || isBootstrappingOnBehalf) return <div className="min-h-screen bg-background flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" /></div>;




  if (wrongAccountToken && !tokenError) {
    const submitConfirm = async (e: React.FormEvent) => {
      e.preventDefault();
      const email = confirmEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setConfirmEmailError('Please Enter A Valid Email Address.');
        return;
      }
      setConfirmingEmail(true);
      setConfirmEmailError(null);
      try {
        const { data } = await supabase.functions.invoke('verify-invite-email', {
          body: { token: wrongAccountToken, email },
        });
        const d = (data as any) || {};
        // "used" still means the email matched (returned applications reuse the link).
        if (d.ok || d.code === 'used') {
          await supabase.auth.signOut({ scope: 'local' });
          navigate(`/vendor/invite?token=${encodeURIComponent(wrongAccountToken)}`, { replace: true });
          return;
        }
        if (d.code === 'expired') setConfirmEmailError('This Link Has Expired. Please Ask Your Buyer To Resend The Invitation.');
        else if (d.code === 'rate_limited') setConfirmEmailError('Too Many Attempts. Please Try Again After 15 Minutes.');
        else setConfirmEmailError('This Email Does Not Match The Invitation.');
      } catch {
        setConfirmEmailError('We Could Not Check The Email Right Now. Please Try Again.');
      } finally {
        setConfirmingEmail(false);
      }
    };
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <form onSubmit={submitConfirm} className="max-w-md w-full bg-card rounded-lg shadow-lg p-6 space-y-4">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold">Confirm Your Invitation Email</h2>
            <p className="text-sm text-muted-foreground">
              This browser is signed in with another account. Enter the email address this invitation was sent to.
            </p>
          </div>
          <input
            type="email"
            autoFocus
            value={confirmEmail}
            onChange={(e) => { setConfirmEmail(e.target.value); setConfirmEmailError(null); }}
            placeholder="vendor@company.com"
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {confirmEmailError && <p className="text-sm text-destructive">{confirmEmailError}</p>}
          <Button type="submit" className="w-full" disabled={confirmingEmail || !confirmEmail.trim()}>
            {confirmingEmail ? 'Checking…' : 'Verify And Continue'}
          </Button>
        </form>
      </div>
    );
  }

  // Show error if token validation failed
  if (tokenError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card rounded-lg shadow-lg p-6 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
            <X className="h-6 w-6 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground mb-6">{tokenError}</p>
          <p className="text-sm text-muted-foreground">
            Please contact the administrator for a new invitation link.
          </p>
        </div>
      </div>
    );
  }

  if (isSubmitted && !isEditMode) {
    return (
      <div className="min-h-screen bg-background">
        <header className="h-16 border-b bg-white px-6 grid grid-cols-3 items-center sticky top-0 z-50 shadow-sm">
          <div />
          <div className="flex justify-center">
            {isTokenMode ? (
              <span className="text-lg sm:text-2xl font-bold text-foreground whitespace-nowrap">Vyapaar Portal</span>
            ) : (
              <Link to="/" className="flex items-center">
                <span className="text-lg sm:text-2xl font-bold text-foreground whitespace-nowrap">Vyapaar Portal</span>
              </Link>
            )}
          </div>
          <div className="flex items-center justify-end">
            <img src={ramkyLogo} alt="Ramky" className="h-10 w-auto object-contain" />
          </div>
        </header>
        <SuccessScreen
          status={isExistingMode ? 'submitted' : vendorStatusState}
          vendorId={isExistingMode ? undefined : vendorId || undefined}
          referenceNumber={submittedReferenceNumber ?? (existingVendor as any)?.reference_number ?? undefined}
          existingVendorRefNumber={isExistingMode ? (existingVendor as any)?.existing_vendor_ref_number ?? submittedReferenceNumber : undefined}
          sapVendorCode={isExistingMode ? existingVendorCode : undefined}
          financeComments={isExistingMode ? null : (existingVendor as any)?.finance_comments}
          purchaseComments={isExistingMode ? null : (existingVendor as any)?.purchase_comments}
          onEdit={isExistingMode || isTokenMode ? undefined : handleStartEdit}
          onBack={isExistingOnBehalf ? () => navigate('/admin/invitations?process=existing') : isTokenMode ? undefined : () => navigate('/admin/invitations')}
          backLabel={isExistingOnBehalf ? 'Back to Existing Vendor Invitations' : undefined}
        />
      </div>
    );
  }

  const canProceed = isCurrentStepEditable && canProceedFromCurrentStep();
  const validationMessage = !isCurrentStepEditable ? 'This step was not reopened for clarification.' : getValidationMessage();

  // Gating screen — choose vendor type BEFORE showing the registration tabs
  if (!vendorTypeChosen && !isSubmitted) {
    const confirmChoice = () => {
      if (pendingChoiceType !== formData.vendorType) {
        handleVendorTypeChange(pendingChoiceType);
      }
      setVendorTypeChosen(true);
      setCurrentStep(1);
    };
    return (
      <main className="min-h-screen overflow-hidden bg-registration-backdrop lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(360px,1fr)]">
        <section className="relative h-[42vh] min-h-[260px] overflow-hidden lg:h-screen lg:min-h-0" aria-label="Ramky Group businesses">
          <img
            src={registrationCollage}
            alt="Ramky Group infrastructure, real estate, industrial and water treatment projects"
            className="h-full w-full object-cover object-center"
          />
        </section>

        <section className="flex min-h-[58vh] items-center justify-center px-5 py-10 lg:min-h-screen lg:px-8">
          <div className="w-full max-w-[360px] rounded-2xl border border-registration-panel-border bg-registration-panel p-6 text-registration-panel-foreground shadow-registration-panel sm:p-7">
            <div className="mb-5 h-3 w-7 rounded-full bg-registration-indicator p-0.5" aria-hidden="true">
              <span className="block h-2 w-2 rounded-full bg-registration-accent" />
            </div>

            <h1 className="mb-5 text-xl font-bold leading-tight sm:text-2xl">Select Vendor Type</h1>

            {isTokenMode && invitationEmail && (
              <div className="mb-4 rounded-lg border border-registration-panel-border bg-registration-panel-muted p-2.5">
                <p className="break-all text-xs text-registration-panel-muted-foreground">
                  <span className="font-semibold text-registration-panel-foreground">Invited Email:</span> {invitationEmail}
                </p>
              </div>
            )}

            {renderExistingVendorIdentity()}

            <VendorTypeSelector
              value={pendingChoiceType}
              onChange={setPendingChoiceType}
              disabled={isSubmitting}
            />

            <div className="flex justify-center pt-6">
              <Button
                type="button"
                variant="outline"
                onClick={confirmChoice}
                disabled={isSubmitting}
                className="h-11 min-w-[180px] border-registration-button-border bg-registration-button text-registration-button-foreground font-bold uppercase tracking-normal hover:bg-registration-button-hover hover:text-registration-button-foreground"
              >
                Continue
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>
    );
  }


  return (
    <DocumentStorageBucketProvider bucket={isExistingMode ? 'existing-vendor-documents' : 'vendor-documents'}>
    <div className="ramky-brand-bg min-h-screen flex flex-col">
      {/* Header */}
      <header className="h-16 border-b bg-white px-6 grid grid-cols-3 items-center sticky top-0 z-50 shadow-sm">
        <div />
        <div className="flex justify-center">
          {isTokenMode ? (
            <span className="text-lg sm:text-2xl font-bold text-foreground whitespace-nowrap">Vyapaar Portal</span>
          ) : (
            <Link to="/" className="flex items-center">
              <span className="text-lg sm:text-2xl font-bold text-foreground whitespace-nowrap">Vyapaar Portal</span>
            </Link>
          )}
        </div>
        <div className="flex items-center justify-end gap-4">
          <AutoSaveIndicator state={autoSaveState} lastSavedAt={lastSavedAt} className="hidden sm:flex" />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2">
                <HelpCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Help</span>
              </Button>
            </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Help & Support</SheetTitle>
              <SheetDescription>Need assistance with registration?</SheetDescription>
            </SheetHeader>
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Mail className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Email Support</p>
                  <p className="text-sm text-muted-foreground">vyapaarsupport@ramky.com</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Phone className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Phone Support</p>
                  <p className="text-sm text-muted-foreground">+91 40 2354 6789</p>
                </div>
              </div>
              <Link to="/support" className="flex items-center gap-2 text-sm text-primary hover:underline">
                <MessageSquare className="h-4 w-4" />Visit Help Center
              </Link>
            </div>
          </SheetContent>
          </Sheet>
          <img src={ramkyLogo} alt="Ramky" className="h-10 w-auto object-contain" />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-col flex-1 max-w-[1280px] mx-auto w-full">
        {isExistingOnBehalf && (
          <div className="mx-4 sm:mx-6 mt-3 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3">
            <span><strong>On Behalf Of {existingVendorName || 'Existing Vendor'}</strong><span className="block text-muted-foreground">You remain signed in as the buyer. All actions are recorded under your name.</span></span>
            <Button variant="outline" size="sm" asChild><Link to="/admin/invitations?process=existing">Return To Invitations</Link></Button>
          </div>
        )}
        {onBehalfInvitationId && (
          <div className="mx-4 sm:mx-6 mt-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              You are filling this form on behalf of{' '}
              <span className="font-semibold">{invitationEmail}</span>. The vendor will not receive a login until you submit; the submission follows the standard approval workflow.
            </span>
          </div>
        )}
        {/* Horizontal Step Indicator (sticky bar above the form card) */}
        <div className="sticky top-14 z-40 bg-card border-b shadow-sm px-4 sm:px-6 py-3">
          {/* Desktop / tablet: full horizontal stepper */}
          <div className="hidden md:flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <HorizontalStepIndicator
                steps={registrationSteps}
                currentStep={currentStep}
                completedSteps={completedSteps}
                onStepClick={handleStepClick}
              />
            </div>
          </div>

          {/* Mobile: compact pill + thin progress bar */}
          <div className="md:hidden space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center h-6 px-2 rounded-full bg-primary/10 text-primary text-[11px] font-semibold shrink-0">
                  Step {Math.max(1, registrationSteps.findIndex(s => s.id === currentStep) + 1)} of {registrationSteps.length}
                </span>
                <span className="text-xs font-medium text-foreground truncate">
                  {registrationSteps.find(s => s.id === currentStep)?.title}
                </span>
              </div>
            </div>
            <AutoSaveIndicator state={autoSaveState} lastSavedAt={lastSavedAt} />
          </div>
        </div>

        {/* Vendor Type chip (shown after type is chosen) */}
        {!isSubmitted && (
          <div className="px-3 sm:px-6 pt-2 md:pt-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Vendor Type: {isInternational ? 'International' : 'Domestic'}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs rounded-lg gap-1.5"
              disabled={isSubmitting}
              onClick={() => setShowTypeBackConfirm(true)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to main screen
            </Button>

          </div>
        )}

        {/* Form Card */}
        <main className="flex-1 overflow-auto p-3 sm:p-4 lg:p-6">
          {/* Rejection remarks banner — shown when a buyer/approver has returned the application to the vendor */}
          {(vendorStatusState === 'returned_to_vendor' || vendorStatusState === 'returned_to_buyer') && (existingVendor as any)?.last_rejection_comments && (
            <div className="mb-3 rounded-[10px] border border-destructive/40 bg-destructive/5 p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-destructive">
                    Application returned for corrections
                    {(existingVendor as any)?.last_rejection_stage && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        (from {String((existingVendor as any).last_rejection_stage).replace(/_/g, ' ')})
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">
                    {(existingVendor as any).last_rejection_comments}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Update the necessary fields and resubmit. Your previously uploaded documents are retained.
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="bg-card rounded-[10px] shadow-enterprise-md border">
            {isExistingMode && <div className="px-4 sm:px-6 pt-4">{renderExistingVendorIdentity()}</div>}
            {isExistingMode && existingRecord?.status === 'clarification_pending' && (
              <div className="mx-4 sm:mx-6 mb-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
                <p className="font-semibold">Clarification Requested</p>
                <p className="mt-1 whitespace-pre-wrap">{existingRecord.clarification_comments || 'Please review the requested changes before resubmitting.'}</p>
                <p className="mt-1 text-muted-foreground">Only the requested information can be changed before resubmission.</p>
              </div>
            )}

            {/* Optional invited-email banner (only in token mode) */}
            {isTokenMode && invitationEmail && (
              <div className="px-4 sm:px-6 pt-3">
                <div className="p-2.5 bg-primary/5 border border-primary/20 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Invited Email:</span> {invitationEmail}
                  </p>
                </div>
              </div>
            )}

            {/* Form Content */}
            <fieldset disabled={!isCurrentStepEditable} className="p-3 sm:p-5" key={`step-${formData.vendorType}-${resetNonce}`}>
              {/* Step 1 stays mounted across navigation so in-progress KYC
                  inputs (MSME manual entry, picked files, OCR previews, etc.)
                  survive when the user moves to another step and returns. */}
              <div style={{ display: currentStep === 1 ? 'block' : 'none' }}>
                {isInternational ? (
                  <IntlDocumentsStep
                    vendorId={isExistingMode ? null : vendorId}
                    data={(formData.international ?? EMPTY_INTERNATIONAL_DATA).documents}
                    onChange={(d) => setIntlSlice('documents', d)}
                  />
                ) : (
                  <DocumentVerificationStep
                    vendorId={isExistingMode ? undefined : vendorId}
                    initialData={verifiedData}
                    initialTab={pendingDocTab}
                    onComplete={handleDocVerificationComplete}
                    onStageChange={handleDocStageChange}
                  />
                )}
              </div>
              {currentStep !== 1 && renderStep()}
            </fieldset>


            {/* Action Bar - Inside Card */}
            <div className="px-6 py-4 border-t bg-muted/30 rounded-b-[10px]">
              {/* Validation Warning */}
              {!canProceed && validationMessage && (
                <div className="flex items-center gap-2 px-4 py-2.5 mb-4 bg-warning/10 text-warning-foreground rounded-lg border border-warning/30">
                  <ShieldAlert className="h-4 w-4 text-warning shrink-0" />
                  <span className="text-sm font-medium">{validationMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                {/* Left side - Cancel (hidden in token mode) */}
                {!isTokenMode && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleCancel}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                )}
                {isTokenMode && <div />} {/* Spacer */}

                {/* Right side - Navigation and Actions */}
                <div className="flex items-center gap-3">
                  {/* Save as Draft */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSaveAsDraft}
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save Draft
                  </Button>

                  {/* Back Button */}
                  {!isFirstStep && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleBack}
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      Previous
                    </Button>
                  )}

                  {/* Next / Submit Button */}
                  {isLastStep ? (
                    <Button
                      type="button"
                      onClick={openSubmitComment}
                      disabled={isSubmitting || !formData.declaration?.selfDeclared || !formData.declaration?.termsAccepted}
                      className={cn(
                        "min-w-[160px]",
                        (!formData.declaration?.selfDeclared || !formData.declaration?.termsAccepted) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Submit
                    </Button>
                  ) : (
                    isInternational && currentStep === 1 ? (
                      <Button
                        type="button"
                        onClick={handleIntlDocsContinue}
                        className="min-w-[120px]"
                      >
                        Continue
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    ) : (
                      <Button
                        type="submit"
                        form={isInternational ? "step-form" : currentStep === 1 ? "step-form-1" : currentStep === 2 ? "step-form-2" : "step-form"}
                        disabled={!canProceed}
                        className={cn(
                          "min-w-[120px]",
                          !canProceed && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        Continue
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
      <AlertDialog open={submitCommentOpen} onOpenChange={setSubmitCommentOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add Comments (Optional)</AlertDialogTitle>
            <AlertDialogDescription>Any note for the approvers. You can leave this empty and submit.</AlertDialogDescription>
          </AlertDialogHeader>
          <textarea
            value={submitComment}
            maxLength={1000}
            onChange={(e) => setSubmitComment(e.target.value)}
            rows={4}
            placeholder="Enter Comments"
            className="w-full rounded-md border border-input bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="text-right text-xs text-muted-foreground">{submitComment.length}/1000</p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); handleSubmit(); }}>Submit Application</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SubmissionSuccessDialog
        open={submissionSuccess.open}
        inviter={submissionSuccess.inviter}
        status={submissionSuccess.status}
        vendorIdentity={submissionSuccess.vendorIdentity}
        errorMessage={submissionSuccess.errorMessage}
        successMessage={isExistingMode ? 'Your existing-vendor registration has been submitted successfully. The configured approval or reconciliation process can now continue.' : undefined}
        onClose={handleSubmissionDialogClose}
      />
      <AlertDialog
        open={showTypeBackConfirm}
        onOpenChange={(o) => { if (!isClearingForBack) setShowTypeBackConfirm(o); }}
      >
        <AlertDialogContent onEscapeKeyDown={(e) => { if (isClearingForBack) e.preventDefault(); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Go back to main screen?</AlertDialogTitle>
            <AlertDialogDescription>
              If you go back, the data entered will be cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClearingForBack}>No</AlertDialogCancel>
            <AlertDialogAction
              disabled={isClearingForBack}
              onClick={(e) => { e.preventDefault(); void confirmBackToTypeSelector(); }}
            >
              {isClearingForBack ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Clearing…</>
              ) : (
                'Yes'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {isClearingForBack && (
        <div className="fixed inset-0 z-[100] bg-background/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Clearing your data…</p>
        </div>
      )}
    </div>
    </DocumentStorageBucketProvider>
  );
}
