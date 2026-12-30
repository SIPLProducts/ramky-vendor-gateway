import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PaginatedRecords } from '@/components/ui/paginated-records';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { sapComparisonReference, canSyncVendorDms, approvalRouteLabel, reconciliationQueueStatus, inReconciliationQueue, FIELDS, ADDITIONAL_FIELDS, REVIEW_FIELDS, LABELS, displayValue, sourceValue, savedKycDisplay, submittedReviewName, msmeNameApplicable, valueComparison, reconciliationReadiness, fieldEvidence, reviewComparison, fieldAcknowledgement, acknowledgedFieldCount, allFieldsAcknowledged, dataVerificationStatus, overallReviewStatus, eligibleDocumentIds, retainEligibleSelections, documentSyncStatus, reviewLoadAction, type CoreField, type ReviewField, type Revalidation } from '@/lib/existingVendorReconciliation';
import { ApiLoader } from '@/components/common/ApiLoader';
import { formatDateTime } from '@/lib/dateFormat';
import { ArrowLeft, Eye, MessageSquare, GitCompareArrows, RefreshCw, Search, Download, Info } from 'lucide-react';
import { ExistingVendorCommentsDialog } from '@/components/existing-vendor/ExistingVendorCommentsDialog';
import { VendorReviewDialog } from '@/components/vendor/VendorReviewDialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ImagePreview } from '@/components/vendor/ImagePreview';
import { PdfPreview } from '@/components/vendor/PdfPreview';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CompactActionButton, CompactName } from '@/components/existing-vendor/CompactActionButton';

type Document = { id: string; document_type: string; file_path: string; file_name?: string; mime_type?: string; uploaded_at?: string; is_current?: boolean };
type Event = { id: string; action: string; created_at: string; from_status?: string; to_status?: string; details?: any };
type Detail = { acknowledgedByName?: string; revalidation: Revalidation; documents: Document[]; events: Event[]; sapFetchedAt?: string; sapWarning?: string };
type Action = 'acknowledge' | 'acknowledge_field' | 'compare' | 'list' | 'detail' | 'decision' | 'clarify' | 'reconcile' | 'confirm_manual_sync' | 'refresh_sap';
async function request<T>(action: Action, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-existing-vendor-reconciliation', { body: { action, ...payload } });
  let responseData = data;
  if (error && !responseData) {
    try { responseData = await (error as any).context?.clone?.().json(); } catch { /* safe fallback below */ }
  }
  if (error || !responseData || responseData.error || responseData.success === false) throw new Error(responseData?.error || error?.message || 'The request could not be completed. Refresh and try again.');
  return responseData as T;
}
const humanize = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const statusLabel = (value: string) => ['invited', 'draft', 'submitted', 'in_approval', 'clarification_pending', 'reconciliation_pending', 'under_review', 'reconciled', 'synced_to_sap', 'completed', 'rejected', 'cancelled'].includes(value) ? humanize(value) : 'Unknown Status';
function Failure({ retry }: { retry: () => void }) {
  return <div role="alert" className="space-y-2 rounded-md border border-destructive p-4 text-destructive"><p>Unable To Load Records. Your Access May Have Changed Or The Service May Be Unavailable.</p><Button variant="outline" onClick={retry}>Try Again</Button></div>;
}
export default function ExistingVendorReconciliation() {
  const [search, setSearch] = useState('');
  const { id } = useParams();
  const [routeParams] = useSearchParams();
  const navigate = useNavigate();
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [viewFor, setViewFor] = useState<string | null>(null);
  const queue = useQuery({ queryKey: ['existing-vendor-reconciliation', 'list'], enabled: !id, queryFn: async () => {
    const result = await request<{ items: Revalidation[] }>('list');
    if (!Array.isArray(result.items)) throw new Error('Invalid Queue Response');
    return result.items;
  } });
  const filtered = (queue.data ?? []).filter(inReconciliationQueue).filter(r => [approvalRouteLabel(r), reconciliationQueueStatus(r), r.vendor_name, r.sap_vendor_code, r.bp_number, r.status, sapComparisonReference(r), r.existing_vendor_ref_number, r.buyer_company, r.invited_by_name, r.invited_by_email, r.gstin, r.location].some(v => v?.toLowerCase().includes(search.trim().toLowerCase())));
  const commentsRecord = (queue.data ?? []).find(r => r.id === commentsFor) || null;
  const viewRecord = (queue.data ?? []).find(r => r.id === viewFor) || null;
  if (id) return <main className="existing-vendor-compact space-y-3 text-foreground">
    <Link to={routeParams.get('from') === 'all' ? '/existing-vendors' : '/sap/existing-vendor-reconciliation'} className="inline-flex items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" /> {routeParams.get('from') === 'all' ? 'Back to All Existing Vendor' : 'Back to Queue'}</Link>
    {/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? <ExistingVendorReviewWorkbench key={id} id={id} /> : <p role="alert">Invalid Vendor Comparison Link.</p>}
  </main>;
  return <main className="existing-vendor-compact space-y-3 text-foreground">
    <header><h1 className="text-2xl font-semibold">Existing Vendor Reconciliation</h1><p className="text-muted-foreground">Compare submitted data with SAP and acknowledge your review.</p></header>
    <Card><CardHeader className="existing-vendor-card-header"><div className="existing-vendor-toolbar"><CardTitle>Reconciliation Queue</CardTitle>{queue.data && <span className="text-xs text-muted-foreground">{filtered.length} Records</span>}<label className="existing-vendor-search"><span className="sr-only">Search Vendors</span><Search aria-hidden="true" className="h-4 w-4 text-muted-foreground" /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Vendor, Reference, Buyer, SAP Code, GSTIN Or Status" /></label><CompactActionButton label="Refresh Queue" disabled={queue.isFetching} onClick={() => void queue.refetch()}><RefreshCw className={`h-4 w-4 ${queue.isFetching ? 'animate-spin' : ''}`} /></CompactActionButton></div></CardHeader><CardContent className="space-y-3">
      {queue.isPending ? <ApiLoader label="Loading Reconciliation Queue…" /> : queue.isError ? <Failure retry={() => void queue.refetch()} /> : !filtered.length ? <p role="status">{search ? 'No Vendors Match Your Search.' : 'No Vendors Awaiting Reconciliation.'}</p> : <>
        <PaginatedRecords items={filtered} resetKey={search}>{items => <div className="overflow-x-auto rounded-md border"><Table className="existing-vendor-queue-table"><TableHeader><TableRow>{['Buyer Company', 'Invited By', 'Vendor', 'Reference Number', 'Existing Vendor Ref Number', 'GSTIN', 'SAP Vendor Code', 'Approval Route', 'Status', 'Actions'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{items.map(r => <TableRow key={r.id}>
          <TableCell><CompactName value={r.buyer_company || '—'} /></TableCell>
          <TableCell className="existing-vendor-buyer"><CompactName value={r.invited_by_name || '—'} />{r.invited_by_email && r.invited_by_email !== r.invited_by_name && <CompactName value={r.invited_by_email} className="text-xs text-muted-foreground" />}</TableCell>
          <TableCell className="existing-vendor-name font-medium"><CompactName value={r.vendor_name || 'Unnamed Vendor'} /></TableCell>
          <TableCell className="font-mono text-sm">{sapComparisonReference(r)}</TableCell>
          <TableCell className="font-mono text-sm">{r.existing_vendor_ref_number || '—'}</TableCell>
          <TableCell className="font-mono text-sm">{r.gstin || '—'}</TableCell>
          <TableCell>{r.sap_vendor_code || '—'}</TableCell>
          <TableCell>{approvalRouteLabel(r)}</TableCell>
          <TableCell><Badge variant="outline">{reconciliationQueueStatus(r)}</Badge></TableCell>
          <TableCell><div className="flex items-center justify-end gap-1"><CompactActionButton label="View Details" aria-label={`View Details ${r.vendor_name || r.sap_vendor_code}`} onClick={() => setViewFor(r.id)}><Eye className="h-4 w-4" /></CompactActionButton><CompactActionButton label="Compare" aria-label={`Compare ${r.vendor_name || r.sap_vendor_code}`} onClick={() => navigate(`/existing-vendor/reconciliation/${encodeURIComponent(r.id)}`)}><GitCompareArrows className="h-4 w-4" /></CompactActionButton><CompactActionButton label="Comments" aria-label={`Comments ${r.vendor_name || r.sap_vendor_code}`} onClick={() => setCommentsFor(r.id)}><MessageSquare className="h-4 w-4" /></CompactActionButton></div></TableCell>
        </TableRow>)}</TableBody></Table></div>}</PaginatedRecords>
      </>}
    </CardContent></Card>
    <ExistingVendorCommentsDialog
      open={!!commentsFor}
      onOpenChange={(open) => { if (!open) setCommentsFor(null); }}
      revalidationId={commentsFor}
      vendorName={commentsRecord?.vendor_name}
      referenceNumber={commentsRecord ? sapComparisonReference(commentsRecord) : undefined}
    />
    <VendorReviewDialog
      existingVendor={viewRecord}
      open={!!viewFor}
      onOpenChange={(open) => { if (!open) setViewFor(null); }}
      description="Review Existing Vendor details"
      allowDocumentDownload
    />
  </main>;
}
export function ExistingVendorReviewWorkbench({ id, readOnly = false }: { id: string; readOnly?: boolean }) {
  const client = useQueryClient();
  const [comments, setComments] = useState('');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const [params, setParams] = useSearchParams();
  const activeTab = params.get('tab') === 'dms' ? 'dms' : 'data';
  const [fieldToAcknowledge, setFieldToAcknowledge] = useState<ReviewField | null>(null);
  const [fieldRemark, setFieldRemark] = useState('');
  const query = useQuery({ queryKey: ['existing-vendor-reconciliation', readOnly ? 'saved-preview' : 'compare', id], retry: false, refetchOnWindowFocus: false, queryFn: async () => {
    const result = await request<Detail>(reviewLoadAction(readOnly), { id });
    if (!result.revalidation || result.revalidation.id !== id || !Array.isArray(result.documents) || !Array.isArray(result.events)) throw new Error('Invalid Detail Response');
    if (!readOnly) await client.invalidateQueries({ queryKey: ['existing-vendor-reconciliation', 'list'] });
    return result;
  } });
  const mutation = useMutation({ mutationFn: ({ action, payload }: { action: Action; payload?: Record<string, unknown> }) => request(action, { id, ...payload }), onSuccess: async (_result, variables) => {
    const fieldAction = variables.action === 'acknowledge_field';
    setNotice(fieldAction ? 'Field acknowledged. The saved review and remark are shown in the row.' : 'Vendor data acknowledged. SAP values and KYC results are unchanged.');
    setFieldToAcknowledge(null); setFieldRemark('');
    if (!fieldAction) { setComments(''); setReviewConfirmed(false); }
    const detail = await request<Detail>('detail', { id });
    client.setQueryData<Detail>(['existing-vendor-reconciliation', 'compare', id], previous => ({ ...detail, sapFetchedAt: previous?.sapFetchedAt }));
    await client.invalidateQueries({ queryKey: ['existing-vendor-reconciliation', 'list'] });
    await client.invalidateQueries({ queryKey: ['all-existing-vendors'] });
  } });
  const busy = mutation.isPending || query.isFetching;
  const run = (action: Action, payload: Record<string, unknown> = {}) => { if (readOnly) return; setNotice(''); mutation.mutate({ action, payload }); };
  if (query.isPending) return <ApiLoader label={readOnly ? "Loading Saved Vendor Review…" : "Loading Vendor Comparison…"} />;
  if (query.isError || !query.data) return <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 space-y-3"><h2 className="font-semibold">{readOnly ? 'Unable to load saved vendor review' : 'Unable to compare with live SAP'}</h2><p>{(query.error as Error)?.message || 'SAP details could not be loaded.'}</p><p className="text-sm text-muted-foreground">{readOnly ? 'No fresh SAP request or review change has been made.' : 'No comparison is shown from cached or incomplete SAP data.'}</p><Button variant="outline" onClick={() => void query.refetch()}>Try Again</Button></div>;
  const { revalidation: r, documents, events } = query.data;
  const readiness = reconciliationReadiness(r);
  const hasSavedComparison = Object.keys(r.current_sap_snapshot || {}).length > 0;
  const commentsReady = comments.trim().length > 0;
  const fieldCount = acknowledgedFieldCount(r);
  const allAcknowledged = allFieldsAcknowledged(r);
  const overallVerification = dataVerificationStatus(r);
  const acknowledged = overallVerification === 'Verified';
  const overallStatus = overallReviewStatus(r);
  const beginFieldAcknowledgement = (field: ReviewField) => {
    if (reviewComparison(r, field) === 'Matched') {
      run('acknowledge_field', { field, expectedUpdatedAt: r.updated_at });
    } else {
      setNotice(''); setFieldRemark(''); setFieldToAcknowledge(field);
    }
  };
  const submitFieldAcknowledgement = () => {
    if (!fieldToAcknowledge || !fieldRemark.trim()) return;
    run('acknowledge_field', { field: fieldToAcknowledge, remark: fieldRemark.trim(), expectedUpdatedAt: r.updated_at });
  };
  return <section aria-label="Vendor Reconciliation Detail" className="existing-vendor-review space-y-3">
    <Card className="border-primary/20"><CardContent className="p-3 space-y-2">
      <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">{readOnly ? 'Existing Vendor · Saved Review Preview' : 'Existing Vendor · SAP & KYC Comparison'}</p><h1 className="text-2xl font-semibold mt-2">{r.vendor_name || 'Vendor Review'}</h1></div><Badge variant="outline" className="self-start">{statusLabel(r.status)}</Badge></div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm"><span>SAP Vendor Code: <strong>{r.sap_vendor_code || '—'}</strong></span><span>BP Number: <strong>{r.bp_number || '—'}</strong></span><span>Reference Number: <strong>{readOnly ? r.reference_number || '—' : sapComparisonReference(r)}</strong></span><span>Existing Vendor Ref Number: <strong>{r.existing_vendor_ref_number || '—'}</strong></span>{!readOnly && <span>Live SAP fetched: <strong>{query.data.sapFetchedAt ? formatDateTime(query.data.sapFetchedAt) : '—'}</strong></span>}</div>
    </CardContent></Card>
    {readOnly && <p role="status" className="rounded-md border bg-muted/30 p-3">Read-only saved review. Viewing does not refresh SAP or change acknowledgements.</p>}
    {readOnly && !hasSavedComparison && <p role="status" className="rounded-md border p-3">No saved SAP comparison is available. Submitted details, acknowledgements and documents are shown as stored.</p>}
    {query.data.sapWarning && <p role="status" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">{query.data.sapWarning}</p>}
    <Tabs value={activeTab} onValueChange={tab => setParams(previous => { const next = new URLSearchParams(previous); next.set('tab', tab); return next; })}>
      <TabsList aria-label="Vendor review tabs"><TabsTrigger value="data">Vendor Data</TabsTrigger><TabsTrigger value="dms">Vendor DMS</TabsTrigger></TabsList>
      <TabsContent value="data" className="space-y-3">
    <div className="flex flex-wrap gap-3 rounded-lg border bg-card p-4 text-sm"><span>Vendor Data: <Badge variant={overallVerification === 'Verified' ? 'default' : 'secondary'}>{overallVerification}</Badge></span><span>DMS: <Badge variant="outline">{r.dms_synced_at ? 'Synced' : 'Pending'}</Badge></span><span>Overall Status: <Badge variant={overallStatus === 'Completed' ? 'default' : 'outline'}>{overallStatus}</Badge></span></div>
    {mutation.isError && <p role="alert" className="text-destructive">{(mutation.error as Error)?.message || 'Acknowledgement failed. Refresh and try again.'}</p>}
    {notice && <p role="status">{notice}</p>}
    <Button variant="outline" disabled={busy} onClick={() => void query.refetch()}>{readOnly ? 'Refresh Saved Review' : 'Refresh Comparison'}</Button>
    <Card><CardHeader className="existing-vendor-card-header"><CardTitle>Field Comparison</CardTitle></CardHeader><CardContent><p className="existing-vendor-help">{readOnly ? 'Saved comparison results and reviewer acknowledgements. Bank values are masked.' : 'Acknowledge every field. Matched rows save an automatic reviewer remark; Different or Missing Data rows require your remark. Bank values are masked.'}</p>
      <p className="mb-2 text-muted-foreground">Comparison: Current SAP versus Vendor Submitted. Saved KYC Details shows stored evidence, not a fresh check.</p>
      <div className="overflow-x-auto"><Table className="existing-vendor-comparison-table"><TableHeader><TableRow>{['Field', 'Current SAP', 'Vendor Submitted Details', 'Comparison', 'Saved KYC Details', 'Acknowledgement', 'Acknowledged By', 'Remark'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{[...FIELDS, 'account_holder_name' as const].map(field => {
        const row = field === 'account_holder_name' ? { comparison: reviewComparison(r, field), vendorChanged: reviewComparison(r, field) === 'Different', sapChanged: false } : fieldEvidence(r, field);
        return <TableRow key={field} className={fieldAcknowledgement(r, field) ? 'existing-vendor-acknowledged-row' : row.comparison === 'Different' ? 'bg-destructive/5' : 'bg-muted/30'}>
          <TableCell className="font-medium"><ReviewValue value={LABELS[field]} /></TableCell>
          <TableCell className="existing-vendor-value-cell"><ReviewValue value={displayValue(field, sourceValue(r.current_sap_snapshot, field))} /></TableCell>
          <TableCell className="existing-vendor-value-cell"><span className={row.vendorChanged ? 'font-semibold text-destructive' : ''}><ReviewValue value={displayValue(field, sourceValue(r.vendor_submitted_data, field))} /></span></TableCell>
          <TableCell><Badge variant={row.comparison === 'Matched' ? 'default' : row.comparison === 'Different' ? 'destructive' : 'secondary'}>{readOnly && !hasSavedComparison ? 'Not Compared' : row.comparison}</Badge>{row.sapChanged && <p className="mt-2 text-xs text-muted-foreground">SAP changed since invitation</p>}</TableCell>
          <TableCell><SavedKycCell record={r} field={field} /></TableCell>
          <TableCell><FieldAcknowledgement record={r} field={field} busy={busy} editable={!readOnly && readiness.editable} readOnly={readOnly} onAcknowledge={beginFieldAcknowledgement} /></TableCell>
          <AcknowledgementDetails record={r} field={field} />
        </TableRow>;
      })}{(['pan_holder_name', 'msme_entity_name'] as const).map(field => {
        const applicable = field !== 'msme_entity_name' || msmeNameApplicable(r);
        const submitted = submittedReviewName(r, field);
        const sap = r.current_sap_snapshot?.[field];
        return <TableRow key={field}>
          <TableCell className="font-medium"><ReviewValue value={field === 'pan_holder_name' ? 'PAN Holder Name' : 'MSME Entity Name'} /></TableCell>
          <TableCell><ReviewValue value={displayValue('legal_name', sap)} /></TableCell>
          <TableCell><ReviewValue value={displayValue('legal_name', submitted)} />{!applicable && <p className="text-muted-foreground">MSME: No</p>}</TableCell>
          <TableCell><Badge variant="secondary">{!applicable ? 'Not Applicable' : !hasSavedComparison ? 'Not Compared' : valueComparison(sap, submitted)}</Badge></TableCell>
          <TableCell><SavedKycCell record={r} field={field} /></TableCell>
          <TableCell><span className="text-muted-foreground">Display only</span></TableCell><AcknowledgementDetails record={r} />
        </TableRow>;
      })}</TableBody></Table></div>
    </CardContent></Card>
    {!readOnly && !readiness.editable && <p role="status" className="existing-vendor-review-notice">{r.status === 'clarification_pending' ? 'Acknowledgement is unavailable while vendor clarification is pending. Review can resume when the record returns to Reconciliation Pending or Under Review.' : `Acknowledgement is unavailable in ${statusLabel(r.status)} status. Review is available in Reconciliation Pending or Under Review.`}</p>}
    <SapAdditionalDetails record={r} busy={busy} editable={!readOnly && readiness.editable} readOnly={readOnly} onAcknowledge={beginFieldAcknowledgement} />
    <Dialog open={!!fieldToAcknowledge} onOpenChange={open => { if (!open && !busy) { setFieldToAcknowledge(null); setFieldRemark(''); } }}><DialogContent className="existing-vendor-compact"><DialogHeader><DialogTitle>Acknowledge {fieldToAcknowledge ? LABELS[fieldToAcknowledge] : 'Field'}</DialogTitle><DialogDescription>{fieldToAcknowledge ? reviewComparison(r, fieldToAcknowledge) : 'Different or Missing Data'} requires a review remark. This records your review only; it does not change SAP or KYC.</DialogDescription></DialogHeader><div className="space-y-3"><label className="block space-y-2"><span>Remark (Required)</span><Textarea value={fieldRemark} onChange={event => setFieldRemark(event.target.value)} maxLength={4000} disabled={busy} placeholder="Enter your review remark" /></label><p className="text-xs text-muted-foreground">Do not include full bank account or IFSC values in remarks.</p><Button data-existing-action="acknowledge" disabled={busy || !fieldRemark.trim()} onClick={submitFieldAcknowledgement}>Acknowledge</Button></div></DialogContent></Dialog>
    <Card><CardHeader className="existing-vendor-card-header"><CardTitle>Acknowledgement</CardTitle></CardHeader><CardContent className="space-y-3">
      <p className="text-sm text-muted-foreground">Overall acknowledgement marks Vendor Data Verified only after all {REVIEW_FIELDS.length} fields are acknowledged. It does not verify KYC, accept changes or update SAP.</p>
      <p role="status" className="text-sm font-medium">{fieldCount} of {REVIEW_FIELDS.length} fields acknowledged</p>
      {acknowledged ? <div role="status" className="rounded-md border bg-muted/30 p-4 space-y-2"><Badge>Acknowledged</Badge><p>Reviewed By: {query.data.acknowledgedByName || 'Authorized reviewer'}</p><p>{r.acknowledged_at ? formatDateTime(r.acknowledged_at) : ''}</p><p className="whitespace-pre-wrap break-words">Remark: {r.acknowledgement_remark || '—'}</p></div> : readOnly ? <p role="status">Overall acknowledgement: Pending</p> : <>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reviewConfirmed} disabled={busy || !readiness.editable || !allAcknowledged} onChange={e => setReviewConfirmed(e.target.checked)} /><span>I have reviewed every field and the saved verification results</span></label>
        <label className="block space-y-2"><span>Remark (Required)</span><Textarea value={comments} onChange={e => setComments(e.target.value)} maxLength={4000} disabled={busy || !readiness.editable || !allAcknowledged} placeholder="Enter your overall review remark" /></label><p className="text-xs text-muted-foreground">Do not include full bank account or IFSC values in remarks.</p>
        <Button data-existing-action="acknowledge" disabled={busy || !readiness.editable || !commentsReady || !reviewConfirmed || !allAcknowledged} onClick={() => run('acknowledge', { remark: comments.trim(), expectedUpdatedAt: r.updated_at })}>Acknowledge</Button>
        {!allAcknowledged && <p className="text-sm text-muted-foreground">Acknowledge all {REVIEW_FIELDS.length} fields before the overall acknowledgement.</p>}
        {!readiness.editable && <p className="text-sm text-muted-foreground">This record is read-only for acknowledgement.</p>}
      </>}
    </CardContent></Card>
      </TabsContent>
      <TabsContent value="dms" forceMount className="data-[state=inactive]:hidden"><VendorDms record={r} onSynced={async () => { const detail = await request<Detail>('detail', { id }); client.setQueryData<Detail>(['existing-vendor-reconciliation', 'compare', id], previous => ({ ...detail, sapFetchedAt: previous?.sapFetchedAt })); await client.invalidateQueries({ queryKey: ['existing-vendor-reconciliation', 'list'] }); await client.invalidateQueries({ queryKey: ['all-existing-vendors'] }); }} documents={documents} events={events} syncedAt={r.dms_synced_at} refreshing={query.isFetching} readOnly={readOnly} /></TabsContent>
    </Tabs>
  </section>;
}

function SavedKycCell({ record, field }: { record: Revalidation; field: CoreField | 'account_holder_name' | 'pan_holder_name' | 'msme_entity_name' }) {
  const evidence = savedKycDisplay(record, field);
  const displayField = field === 'account_number' || field === 'ifsc_code' ? field : 'legal_name';
  const explanation = evidence.origin === 'Form-derived snapshot'
    ? 'Pending: Saved from the form; independent provider verification is not confirmed.'
    : evidence.status === 'Verified'
      ? 'Verified: Saved KYC evidence agrees with the submission; not a fresh check.'
      : evidence.status === 'Not Applicable'
        ? 'Not Applicable: This check is skipped or not required.'
        : 'Pending: Saved evidence does not confirm verification for this value.';
  const information = [`Source: ${evidence.source} · ${evidence.origin}`, ...(evidence.value ? [`Against submitted: ${evidence.comparison}`] : []), explanation].join('\n');
  return <div className="existing-vendor-kyc-cell">
    <ReviewValue value={displayValue(displayField, evidence.value)} />
    <div className="existing-vendor-kyc-result"><Badge variant={evidence.status === 'Verified' ? 'default' : 'secondary'}>{evidence.status}</Badge><ReviewInfo label={`KYC information for ${field === 'pan_holder_name' ? 'PAN Holder Name' : field === 'msme_entity_name' ? 'MSME Entity Name' : LABELS[field]}`} text={information} /></div>
  </div>;

}

function ReviewValue({ value }: { value: string }) {
  return <Tooltip delayDuration={100}><TooltipTrigger asChild><span tabIndex={0} className="existing-vendor-review-value">{value}</span></TooltipTrigger><TooltipContent side="top" className="existing-vendor-action-tooltip existing-vendor-review-tooltip max-w-[min(32rem,calc(100vw-24px))] text-xs break-words">{value}</TooltipContent></Tooltip>;
}

function ReviewInfo({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen} delayDuration={0}><TooltipTrigger asChild><button type="button" aria-label={label} className="existing-vendor-review-info" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onClick={() => setOpen(true)}><Info aria-hidden="true" size={13} /></button></TooltipTrigger><TooltipContent side="top" collisionPadding={8} className="existing-vendor-action-tooltip existing-vendor-review-tooltip max-w-[min(20rem,calc(100vw-24px))] whitespace-pre-line text-xs leading-relaxed">{text}</TooltipContent></Tooltip>;

}

function FieldAcknowledgement({ record, field, busy, editable, readOnly = false, onAcknowledge }: { record: Revalidation; field: ReviewField; busy: boolean; editable: boolean; readOnly?: boolean; onAcknowledge: (field: ReviewField) => void }) {
  const acknowledgement = fieldAcknowledgement(record, field);
  if (acknowledgement) return <Badge>Acknowledged</Badge>;
  if (readOnly) return <Badge variant="secondary">Pending</Badge>;
  return <div className="existing-vendor-ack-action"><Button data-existing-action="acknowledge" size="sm" variant="outline" disabled={busy || !editable} aria-label={`Acknowledge ${LABELS[field]}`} onClick={() => onAcknowledge(field)}>Acknowledge</Button>{!editable && <ReviewInfo label={`Why Acknowledge ${LABELS[field]} is unavailable`} text={record.status === 'clarification_pending' ? 'Vendor clarification is pending. Acknowledgement becomes available when the record returns to Reconciliation Pending or Under Review.' : `This record is in ${statusLabel(record.status)} status. Acknowledgement is available only in Reconciliation Pending or Under Review.`} />}</div>;
}

function AcknowledgementDetails({ record, field }: { record: Revalidation; field?: ReviewField }) {
  const saved = field ? fieldAcknowledgement(record, field) : undefined;
  return <><TableCell><ReviewValue value={saved?.acknowledged_by_name || (saved ? 'Authorized reviewer' : '—')} /></TableCell><TableCell><ReviewValue value={saved?.remark || '—'} /></TableCell></>;
}

function SapAdditionalDetails({ record, busy, editable, readOnly = false, onAcknowledge }: { record: Revalidation; busy: boolean; editable: boolean; readOnly?: boolean; onAcknowledge: (field: ReviewField) => void }) {
  return <Card><CardHeader className="existing-vendor-card-header"><CardTitle>Contact, Address & Classification</CardTitle></CardHeader><CardContent><p className="existing-vendor-help">{readOnly ? 'Saved contact, address and classification review.' : 'Acknowledge every additional field. Account Holder Name is in Field Comparison. No KYC result is inferred for these rows.'}</p><div className="overflow-x-auto"><Table className="existing-vendor-additional-table"><TableHeader><TableRow><TableHead>Field</TableHead><TableHead>Current SAP</TableHead><TableHead>Vendor Submitted Details</TableHead><TableHead>Result</TableHead><TableHead>Acknowledgement</TableHead><TableHead>Acknowledged By</TableHead><TableHead>Remark</TableHead></TableRow></TableHeader><TableBody>{ADDITIONAL_FIELDS.filter(field => field !== 'account_holder_name').map(field => {
    const comparison = reviewComparison(record, field);
    return <TableRow key={field} className={fieldAcknowledgement(record, field) ? 'existing-vendor-acknowledged-row' : comparison === 'Different' ? 'bg-destructive/5' : 'bg-muted/30'}><TableCell className="font-medium"><ReviewValue value={LABELS[field]} /></TableCell><TableCell className="existing-vendor-value-cell"><ReviewValue value={displayValue(field, sourceValue(record.current_sap_snapshot, field))} /></TableCell><TableCell className="existing-vendor-value-cell"><ReviewValue value={displayValue(field, sourceValue(record.vendor_submitted_data, field))} /></TableCell><TableCell><Badge variant={comparison === 'Matched' ? 'default' : comparison === 'Different' ? 'destructive' : 'secondary'}>{readOnly && !Object.keys(record.current_sap_snapshot || {}).length ? 'Not Compared' : comparison}</Badge></TableCell><TableCell><FieldAcknowledgement record={record} field={field} busy={busy} editable={editable} readOnly={readOnly} onAcknowledge={onAcknowledge} /></TableCell><AcknowledgementDetails record={record} field={field} /></TableRow>;
  })}</TableBody></Table></div></CardContent></Card>;
}

function VendorDms({ record, onSynced, documents, events, syncedAt, refreshing, readOnly = false }: { record: Revalidation; onSynced: () => Promise<void>; documents: Document[]; events: Event[]; syncedAt?: string | null; refreshing: boolean; readOnly?: boolean }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ document: Document; blob: Blob; url: string } | null>(null);
  const sendingRef = useRef(false);
  const [resultMessage, setResultMessage] = useState('');
  const [dmsResult, setDmsResult] = useState<{ success: boolean; message: string; completed?: boolean; documentCount?: number; sapRows?: Record<string, unknown>[]; documents?: { fileName: string }[] } | null>(null);
  const [showDmsResult, setShowDmsResult] = useState(false);
  const sync = useMutation({ mutationFn: async () => {
    const { data, error: invokeError } = await supabase.functions.invoke('sync-existing-vendor-dms', { body: { id: record.id, documentIds: selectedIds, expectedUpdatedAt: record.updated_at } });
    let response = data;
    if (invokeError && !response) { try { response = await (invokeError as any).context?.clone?.().json(); } catch { /* safe fallback */ } }
    if (invokeError || !response || response.error || response.success !== true) throw new Error(response?.error || invokeError?.message || 'DMS sync was not confirmed. Try again.');
    return response;
  } });
  const eligible = eligibleDocumentIds(documents);
  const eligibleKey = eligible.join('|');
  const selectedIds = retainEligibleSelections(selected, eligible);
  useEffect(() => { setSelected(previous => retainEligibleSelections(previous, eligibleKey.split('|'))); }, [eligibleKey]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const canSync = canSyncVendorDms(record);
  const locked = refreshing || busy || sync.isPending;
  const disabledReason = syncedAt && record.status === 'completed' ? 'All current documents have a saved completed DMS sync.' : !canSync ? 'Complete vendor data acknowledgement before syncing documents.' : !eligible.length ? 'No current documents are available.' : !selectedIds.length ? 'Select current documents to sync.' : 'Only selected current documents will be sent to SAP.';
  async function sendSelected() {
    if (readOnly || !canSync || locked || !selectedIds.length || sendingRef.current) return;
    sendingRef.current = true; setError(''); setResultMessage('');
    try {
      const result = await sync.mutateAsync();
      setResultMessage(result.message || 'SAP confirmed the selected documents.');
      setDmsResult({ ...result, message: result.message || 'SAP confirmed the selected documents.' });
      setShowDmsResult(true);
      setSelected([]);
      try { await onSynced(); } catch { setError('Upload confirmed, but the saved review could not be refreshed. Refresh the page before sending again.'); }
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'DMS sync failed.';
      setError(message); setDmsResult({ success: false, message }); setShowDmsResult(true);
    }
    finally { sendingRef.current = false; }
  }
  async function view(doc: Document) {
    setBusy(true); setError('');
    try {
      const { data, error } = await supabase.storage.from('existing-vendor-documents').download(doc.file_path);
      if (error || !data) throw new Error('Preview unavailable. Check your document access and try again.');
      setPreview({ document: doc, blob: data, url: URL.createObjectURL(data) });
    } catch { setError('Preview unavailable. Check your document access and try again.'); } finally { setBusy(false); }
  }
  async function download(doc: Document) {
    setBusy(true); setError('');
    try {
      const { data, error } = await supabase.storage.from('existing-vendor-documents').createSignedUrl(doc.file_path, 60, { download: doc.file_name || true });
      if (error || !data?.signedUrl) throw new Error('Download unavailable.');
      const anchor = document.createElement('a'); anchor.href = data.signedUrl; anchor.rel = 'noopener noreferrer'; document.body.appendChild(anchor); anchor.click(); anchor.remove();
    } catch { setError('Download unavailable. Check your document access and try again.'); } finally { setBusy(false); }
  }
  return <Card><CardHeader className="existing-vendor-card-header"><CardTitle>Vendor DMS <Badge variant="outline">{syncedAt ? 'Synced' : 'Pending'}</Badge></CardTitle></CardHeader><CardContent className="space-y-3"><p className="existing-vendor-help">{readOnly ? 'Saved documents and synchronization results. ' : 'Select current documents and click Sync Selected Documents to send them to SAP. '}{syncedAt ? 'The badge shows the recorded overall sync; per-file statuses below apply to each file version.' : 'Documents remain Pending until SAP confirms their sync.'} Previous versions remain available for viewing and download.</p>
    {!readOnly && <>
    <div className="flex flex-wrap items-center gap-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={eligible.length > 0 && selectedIds.length === eligible.length} disabled={!eligible.length || locked} onChange={e => setSelected(e.target.checked ? eligible : [])} />Select All Current Documents</label><Button data-existing-action="clear" variant="outline" disabled={!selectedIds.length || locked} onClick={() => setSelected([])}>Clear Selection</Button><p role="status" className="text-sm font-medium">{selectedIds.length} of {eligible.length} current documents selected</p><Button data-existing-action="sync" disabled={!canSync || !selectedIds.length || locked} onClick={() => void sendSelected()} aria-describedby="dms-pending-reason">{sync.isPending ? 'Syncing Documents…' : 'Sync Selected Documents'}</Button></div>
    <p id="dms-pending-reason" className="text-xs text-muted-foreground">{disabledReason} Selecting checkboxes alone never sends documents. Confirmed versions are not sent again.</p>
    </>}
    {resultMessage && <p role="status">{resultMessage}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {!documents.length ? <p>No Documents Available.</p> : <PaginatedRecords items={documents}>{page => <div className="overflow-x-auto"><Table><TableHeader><TableRow>{[...(!readOnly ? ['Select'] : []), 'Document Type', 'File Name', 'Uploaded', 'Version', 'DMS Status', 'Actions'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{page.map(doc => <TableRow key={doc.id}>
      {!readOnly && <TableCell><input type="checkbox" aria-label={`Select ${doc.file_name || doc.id}`} checked={selectedIds.includes(doc.id)} disabled={doc.is_current !== true || locked} onChange={e => setSelected(previous => e.target.checked ? [...new Set([...previous, doc.id])] : previous.filter(id => id !== doc.id))} /></TableCell>}
      <TableCell>{humanize(doc.document_type)}</TableCell><TableCell className="existing-vendor-value-cell">{doc.file_name || 'Unnamed Document'}</TableCell><TableCell>{doc.uploaded_at && !Number.isNaN(Date.parse(doc.uploaded_at)) ? formatDateTime(doc.uploaded_at) : '—'}</TableCell><TableCell><Badge variant="outline">{doc.is_current === true ? 'Current' : doc.is_current === false ? 'Previous' : 'Unconfirmed'}</Badge></TableCell>
      <TableCell><Badge variant="outline">{documentSyncStatus(doc, events)}</Badge></TableCell>
      <TableCell><div className="flex gap-2"><CompactActionButton label="View" disabled={busy} aria-label={`View ${doc.file_name || doc.id}`} onClick={() => void view(doc)}><Eye className="h-4 w-4" /></CompactActionButton><CompactActionButton label="Download" disabled={busy} aria-label={`Download ${doc.file_name || doc.id}`} onClick={() => void download(doc)}><Download className="h-4 w-4" /></CompactActionButton></div></TableCell>
    </TableRow>)}</TableBody></Table></div>}</PaginatedRecords>}
    <p className="text-xs text-muted-foreground">Authorized download links expire after 60 seconds. Per-file Synced requires confirmation for that file version; older overall sync results remain unchanged.</p>
    <Dialog open={showDmsResult} onOpenChange={setShowDmsResult}><DialogContent className="existing-vendor-compact max-w-2xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>DMS Sync Result</DialogTitle><DialogDescription>{dmsResult?.message}</DialogDescription></DialogHeader>
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-2"><span className="font-medium">{record.vendor_name || 'Existing Vendor'}</span><Badge variant={dmsResult?.success ? 'default' : 'destructive'}>{dmsResult?.success ? 'Success' : 'Failed'}</Badge></div>
        <p>SAP Vendor Code: {record.sap_vendor_code || '—'}{typeof dmsResult?.documentCount === 'number' && <> · Uploaded: {dmsResult.documentCount}</>}</p>
        {dmsResult?.success && <p>{dmsResult.completed ? 'Review Completed' : 'Other current documents remain Pending.'}</p>}
        {!!dmsResult?.documents?.length && <ul className="list-disc pl-5">{dmsResult.documents.map((doc, index) => <li key={index} className="break-words">{doc.fileName}</li>)}</ul>}
        {(dmsResult?.sapRows || []).map((row, index) => <div key={index} className="rounded-md border bg-muted/30 p-3 grid grid-cols-2 gap-2">{[['MSGTYP', 'Type'], ['ERDAT', 'Date'], ['UZEIT', 'Time'], ['UNAME', 'User'], ['MSG', 'SAP MSG'], ['LONG_MSG', 'Details']].map(([key, label]) => row[key] != null && row[key] !== '' ? <p key={key} className={['MSG', 'LONG_MSG'].includes(key) ? 'col-span-2 break-words' : 'break-words'}><span className="text-muted-foreground">{label}: </span>{String(row[key])}</p> : null)}</div>)}
      </div><div className="flex justify-end"><Button data-existing-action="sync" onClick={() => setShowDmsResult(false)}>Done</Button></div>
    </DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={open => { if (!open) setPreview(null); }}><DialogContent className="existing-vendor-compact max-w-4xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{preview?.document.file_name || 'Document Preview'}</DialogTitle><DialogDescription>Private Existing Vendor document preview.</DialogDescription></DialogHeader>{preview && (preview.document.mime_type?.startsWith('image/') ? <ImagePreview src={preview.url} alt={preview.document.file_name || 'Vendor Document'} /> : preview.document.mime_type === 'application/pdf' ? <PdfPreview blob={preview.blob} /> : <p>Preview not available for this file type. Use Download to view the file.</p>)}</DialogContent></Dialog>
  </CardContent></Card>;
}
