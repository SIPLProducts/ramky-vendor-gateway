import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiLoader } from '@/components/common/ApiLoader';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ramkyLogo from '@/assets/ramky-logo-transparent.png';
import { DocumentType, ExistingDocument, RevalidationData, RevalidationResponse, Verification, claimRevalidationInvitation, manageRevalidation } from '@/components/existing-vendor/revalidationApi';
import { RevalidationKycCard, revalidationFieldKeys } from '@/components/existing-vendor/RevalidationKycCard';

const types: DocumentType[] = ['pan', 'gst', 'msme', 'bank'];
const clarificationAliases: Record<DocumentType, string[]> = {
  pan: ['pan', 'legal_name'], gst: ['gst', 'gstin', 'legal_name', 'trade_name'], msme: ['msme', 'msme_number', 'legal_name'], bank: ['bank', 'account_number', 'ifsc_code', 'legal_name'],
};

export default function ExistingVendorRevalidation() {
  const [params] = useSearchParams();
  const onBehalfOf = params.get('onBehalfOf') ?? '';
  const token = onBehalfOf ? `onBehalfOf:${onBehalfOf}` : params.get('token') ?? '';
  const [record, setRecord] = useState<RevalidationResponse | null>(null);
  const [data, setData] = useState<RevalidationData>({});
  const [results, setResults] = useState<Partial<Record<DocumentType, Verification>>>({});
  const [documents, setDocuments] = useState<ExistingDocument[]>([]);
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [review, setReview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busyCards, setBusyCards] = useState<Set<DocumentType>>(new Set());
  const [retry, setRetry] = useState(0);
  const mutation = useRef(false);

  function hydrate(response: RevalidationResponse) {
    if (!response?.revalidation?.id) throw new Error('The revalidation record could not be loaded.');
    setRecord(response);
    setData(response.revalidation.vendor_submitted_data ?? {});
    setResults(response.revalidation.kyc_api_results ?? {});
    setDocuments(response.documents ?? []);
    setComments(response.revalidation.submit_comments ?? '');
    setDirty(false);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setRecord(null); setReview(false); setBusyCards(new Set());
    void (async () => {
      try {
        if (!token) throw new Error('Please use the secure invitation link in your email.');
        if (!onBehalfOf) await claimRevalidationInvitation(token);
        if (cancelled) return;
        const response = await manageRevalidation(token, 'get');
        if (!cancelled) hydrate(response);
      } catch (error) {
        if (!cancelled) setError(error instanceof Error ? error.message : 'Unable to open your invitation.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [token, retry]);

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) { if (!dirty) return; event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const revalidation = record?.revalidation;
  const clarification = revalidation?.status === 'clarification_pending';
  const editable = !!revalidation && (['invited', 'draft', 'clarification_pending'].includes(revalidation.status));
  const busy = saving || busyCards.size > 0;
  const scope = revalidation?.clarification_fields ?? [];

  function fieldsFor(type: DocumentType) {
    if (!editable) return [];
    if (!clarification) return revalidationFieldKeys[type];
    return revalidationFieldKeys[type].filter((field) => scope.includes(type) || scope.includes(`${type}.${field}`) || clarificationAliases[type].some((alias) => scope.includes(alias)));
  }
  function documentAllowed(type: DocumentType) {
    return editable && (!clarification || fieldsFor(type).length > 0 || scope.includes(type));
  }

  const ready = results.pan?.verified === true && results.gst?.verified === true && results.bank?.verified === true && (results.msme?.verified === true || data.isMsmeRegistered === false) && data.declarationAccepted === true;

  function changeData(next: RevalidationData) { setData(next); setDirty(true); setNotice(''); }

  async function persist(action: 'save' | 'submit') {
    if (mutation.current || busy || !editable) return;
    if (action === 'submit' && !ready) { setError('Complete all required verifications and the declaration.'); return; }
    mutation.current = true; setSaving(true); setError(''); setNotice('');
    try {
      await manageRevalidation(token, action, { data, kycResults: results, submitComments: comments });
      setDirty(false); setReview(false);
      if (action === 'submit') setRecord((previous) => previous ? { ...previous, revalidation: { ...previous.revalidation, status: 'submitted' } } : previous);
      setNotice(action === 'submit' ? 'Your KYC revalidation has been submitted successfully.' : onBehalfOf ? 'Draft saved. Continue from Existing Vendor Revalidation in Invitations.' : 'Draft saved. Reopen this invitation link to resume.');
      try { hydrate(await manageRevalidation(token, 'get')); } catch { setNotice(action === 'submit' ? 'Submitted successfully. Reopen this link to view the latest status.' : 'Draft saved. The latest status could not be refreshed.'); }
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to save your changes.'); }
    finally { mutation.current = false; setSaving(false); }
  }

  const snapshot = revalidation?.sap_master_snapshot ?? {};
  const invitation = record?.invitation ?? {};
  const header = [
    ['SAP Vendor Code', revalidation?.sap_vendor_code ?? invitation.sap_vendor_code],
    ['BP Number', revalidation?.bp_number ?? snapshot.bp_number],
    ['Vendor Name', revalidation?.vendor_name ?? snapshot.vendor_name],
    ['Company', revalidation?.company_name ?? revalidation?.company_code ?? snapshot.company_name ?? snapshot.company_code],
  ];

  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6"><span className="font-semibold">Vyapaar Portal</span><img src={ramkyLogo} alt="Ramky" className="h-10 w-auto object-contain" /></div></header>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Existing Vendor KYC Revalidation</h1><p className="mt-2 text-sm text-muted-foreground">Review your SAP details and verify your current KYC information.</p></div>
      {onBehalfOf && <div className="rounded-md border border-primary/30 bg-primary/5 p-4 flex flex-wrap justify-between gap-3"><span><strong>On Behalf Of {record?.revalidation.vendor_name || 'Existing Vendor'}</strong><p className="text-sm text-muted-foreground">You remain signed in as the buyer. All actions are recorded under your name.</p></span><Button variant="outline" asChild><Link to="/admin/invitations?process=existing">Return To Invitations</Link></Button></div>}
      {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}{!record && !loading && <Button variant="outline" className="ml-3" onClick={() => setRetry((value) => value + 1)}>Retry</Button>}</div>}
      {notice && <div role="status" className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">{notice}</div>}
      {loading ? <ApiLoader label="Opening Your Secure Revalidation…" hint="Please wait while we verify your invitation." /> : record && <>
        <Card><CardHeader><CardTitle>SAP Vendor Details</CardTitle></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{header.map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value || 'Not Available'}</dd></div>)}</dl></CardContent></Card>
        {!editable && <div className="rounded-md border bg-muted p-4 text-sm"><strong>Read-Only Revalidation</strong><p className="mt-1">Status: {revalidation!.status.replace(/_/g, ' ')}. Your submitted information and documents are available below.</p></div>}
        {clarification && <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm"><h2 className="font-semibold">Clarification Requested</h2><p>{revalidation!.clarification_comments || 'Please review the requested changes before resubmitting.'}</p><p>Only requested fields and documents are editable.</p>{!scope.length && <p>No editable scope was provided. Please contact your buyer.</p>}</div>}
        <label className="flex items-start gap-3 rounded-md border bg-card p-4 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={data.isMsmeRegistered === false} disabled={busy || !editable || (clarification && !clarificationAliases.msme.some((alias) => scope.includes(alias)))} onChange={(event) => changeData({ ...data, isMsmeRegistered: event.target.checked ? false : undefined })} /><span><span className="block font-medium">MSME / Udyam Not Registered</span><span className="text-muted-foreground">I declare that this business is not registered under MSME / Udyam.</span></span></label>
        <div className="grid items-start gap-6 lg:grid-cols-2">{types.map((type) => <RevalidationKycCard key={`${revalidation!.id}-${type}`} type={type} token={token} revalidationId={revalidation!.id} values={data[type] ?? {}} result={results[type]} document={documents.find((document) => document.document_type === type && document.is_current !== false)} editableFields={fieldsFor(type)} allowDocument={documentAllowed(type)} locked={!editable || saving || (type === 'msme' && data.isMsmeRegistered === false)} onValues={(values) => { setData((previous) => ({ ...previous, [type]: values })); setDirty(true); setNotice(''); }} onResult={(result) => { setResults((previous) => ({ ...previous, [type]: result })); setDirty(true); }} onDocument={(document) => { setDocuments((previous) => [document, ...previous.filter((existing) => existing.document_type !== type)]); setDirty(true); }} onBusy={(value) => { setBusyCards((previous) => { const next = new Set(previous); if (value) next.add(type); else next.delete(type); return next; }); }} />)}</div>
        <Card><CardHeader><CardTitle>Declaration And Submission</CardTitle></CardHeader><CardContent className="space-y-5">
          <div className="space-y-2"><Label htmlFor="submit-comments">Submit Comments (Optional)</Label><Textarea id="submit-comments" value={comments} maxLength={4000} disabled={!editable || busy} onChange={(event) => { setComments(event.target.value); setDirty(true); }} /></div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={data.declarationAccepted === true} disabled={!editable || busy} onChange={(event) => changeData({ ...data, declarationAccepted: event.target.checked })} /><span>I confirm that the information and documents provided are accurate, current and belong to this business.</span></label>
          {editable && <>{!ready && <p className="text-sm text-muted-foreground">Verify PAN, GST and Bank, complete MSME verification or declare Not Registered, and accept the declaration.</p>}<div className="flex flex-wrap items-center gap-3"><Button variant="outline" disabled={busy} onClick={() => void persist('save')}>Save Draft</Button><Button disabled={busy || !ready} onClick={() => setReview(true)}>Review And Submit</Button><span className="text-xs text-muted-foreground">{dirty ? 'Unsaved Changes' : 'No Unsaved Changes'}</span></div>{saving && <ApiLoader label="Saving Your Revalidation…" />}</>}
        </CardContent></Card>
      </>}
    </main>
    <Dialog open={review} onOpenChange={(open) => { if (!saving) setReview(open); }}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Confirm KYC Submission</DialogTitle><DialogDescription>Review your verified details. Submitted records cannot be edited unless clarification is requested.</DialogDescription></DialogHeader><dl className="space-y-4 text-sm">{types.map((type) => <div key={type}><dt className="font-semibold">{type.toUpperCase()}</dt><dd className="mt-1 space-y-1 break-words text-muted-foreground">{type === 'msme' && data.isMsmeRegistered === false ? 'Declared Not Registered' : Object.entries(data[type] ?? {}).map(([key, value]) => <p key={key}>{key.replace(/_/g, ' ')}: {value || 'Not Provided'}</p>)}</dd></div>)}</dl>{comments && <div className="rounded-md bg-muted p-3 text-sm"><p className="font-semibold">Submit Comments</p><p className="mt-1 whitespace-pre-wrap break-words">{comments}</p></div>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={saving} onClick={() => setReview(false)}>Back To Editing</Button><Button disabled={busy || !ready} onClick={() => void persist('submit')}>Confirm And Submit</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
