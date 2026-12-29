import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PaginatedRecords } from '@/components/ui/paginated-records';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FIELDS, LABELS, compareField, displayValue, sourceValue, kycValue, reconciliationReadiness, type Field, type Revalidation } from '@/lib/existingVendorReconciliation';
import { ApiLoader } from '@/components/common/ApiLoader';
import { formatDateTime } from '@/lib/dateFormat';
import { ArrowLeft, CheckCircle2, GitCompareArrows, AlertCircle, ShieldCheck, Eye, MessageSquare } from 'lucide-react';
import { ExistingVendorCommentsDialog } from '@/components/existing-vendor/ExistingVendorCommentsDialog';
import { VendorReviewDialog } from '@/components/vendor/VendorReviewDialog';

type Document = { id: string; document_type: string; file_path: string; is_current?: boolean };
type Event = { id: string; action: string; created_at: string; from_status?: string; to_status?: string };
type Detail = { revalidation: Revalidation; documents: Document[]; events: Event[]; sapFetchedAt?: string; sapWarning?: string };
type Action = 'compare' | 'list' | 'detail' | 'decision' | 'clarify' | 'reconcile' | 'confirm_manual_sync' | 'refresh_sap';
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
// Never render arbitrary event payloads/comments: these can contain unmasked bank values.
const eventLabel = (value: string) => ['decision', 'clarify', 'reconcile', 'confirm_manual_sync', 'refresh_sap', 'submitted', 'approved', 'rejected', 'clarification_requested', 'reconciled', 'manual_sync_confirmed', 'manual_sap_sync_confirmed', 'automated_sap_sync_completed', 'dms_sync_completed', 'reconciliation_decision', 'bank_change_pending_second_review', 'sap_snapshot_refreshed'].includes(value) ? humanize(value) : 'Workflow Event';
function Failure({ retry }: { retry: () => void }) {
  return <div role="alert" className="space-y-2 rounded-md border border-destructive p-4 text-destructive"><p>Unable To Load Records. Your Access May Have Changed Or The Service May Be Unavailable.</p><Button variant="outline" onClick={retry}>Try Again</Button></div>;
}
export default function ExistingVendorReconciliation() {
  const [search, setSearch] = useState('');
  const { id } = useParams();
  const navigate = useNavigate();
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [viewFor, setViewFor] = useState<string | null>(null);
  const queue = useQuery({ queryKey: ['existing-vendor-reconciliation', 'list'], enabled: !id, queryFn: async () => {
    const result = await request<{ items: Revalidation[] }>('list');
    if (!Array.isArray(result.items)) throw new Error('Invalid Queue Response');
    return result.items;
  } });
  const filtered = (queue.data ?? []).filter(r => [r.vendor_name, r.sap_vendor_code, r.bp_number, r.status, r.reference_number, r.buyer_company, r.invited_by_name, r.invited_by_email, r.gstin, r.location].some(v => v?.toLowerCase().includes(search.trim().toLowerCase())));
  const commentsRecord = (queue.data ?? []).find(r => r.id === commentsFor) || null;
  const viewRecord = (queue.data ?? []).find(r => r.id === viewFor) || null;
  if (id) return <main className="space-y-6 p-6 text-foreground">
    <Link to="/sap/existing-vendor-reconciliation" className="inline-flex items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" />Back to Queue</Link>
    {/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? <Workbench key={id} id={id} /> : <p role="alert">Invalid Vendor Comparison Link.</p>}
  </main>;
  return <main className="space-y-6 p-6 text-foreground">
    <header><h1 className="text-2xl font-semibold">Existing Vendor Reconciliation</h1><p className="text-muted-foreground">Compare Vendor Changes, Resolve Differences, And Record Manual SAP Sync.</p></header>
    <Card><CardHeader><CardTitle>Reconciliation Queue</CardTitle></CardHeader><CardContent className="space-y-4">
      <label className="block space-y-2"><span>Search Vendors</span><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Vendor, Reference, Buyer, SAP Code, GSTIN Or Status" /></label>
      <Button variant="outline" disabled={queue.isFetching} onClick={() => void queue.refetch()}>Refresh Queue</Button>
      {queue.isPending ? <ApiLoader label="Loading Reconciliation Queue…" /> : queue.isError ? <Failure retry={() => void queue.refetch()} /> : !filtered.length ? <p role="status">{search ? 'No Vendors Match Your Search.' : 'No Vendors Awaiting Reconciliation.'}</p> : <>
        <p className="text-sm text-muted-foreground">{filtered.length} Records</p>
        <PaginatedRecords items={filtered} resetKey={search}>{items => <div className="overflow-x-auto rounded-md border"><Table><TableHeader><TableRow>{['Buyer Company', 'Invited By', 'Vendor', 'Reference Number', 'GSTIN', 'Location', 'SAP Vendor Code', 'BP Number', 'Status', 'Actions'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{items.map(r => <TableRow key={r.id}>
          <TableCell>{r.buyer_company || '—'}</TableCell>
          <TableCell><div>{r.invited_by_name || '—'}</div>{r.invited_by_email && r.invited_by_email !== r.invited_by_name && <div className="text-xs text-muted-foreground">{r.invited_by_email}</div>}</TableCell>
          <TableCell className="font-medium">{r.vendor_name || 'Unnamed Vendor'}</TableCell>
          <TableCell className="font-mono text-sm">{r.reference_number || '—'}</TableCell>
          <TableCell className="font-mono text-sm">{r.gstin || '—'}</TableCell>
          <TableCell>{r.location || '—'}</TableCell>
          <TableCell>{r.sap_vendor_code || '—'}</TableCell>
          <TableCell>{r.bp_number || '—'}</TableCell>
          <TableCell>{statusLabel(r.status)}</TableCell>
          <TableCell><div className="flex items-center justify-end gap-1"><Button variant="outline" size="sm" aria-label={`View Details ${r.vendor_name || r.sap_vendor_code}`} onClick={() => setViewFor(r.id)}><Eye className="mr-1 h-4 w-4" />View Details</Button><Button variant="outline" onClick={() => navigate(`/existing-vendor/reconciliation/${encodeURIComponent(r.id)}`)}>Compare<span className="sr-only"> {r.vendor_name || r.sap_vendor_code}</span></Button><Button variant="ghost" size="icon" title="Comments" aria-label={`Comments ${r.vendor_name || r.sap_vendor_code}`} onClick={() => setCommentsFor(r.id)}><MessageSquare className="h-4 w-4" /></Button></div></TableCell>
        </TableRow>)}</TableBody></Table></div>}</PaginatedRecords>
      </>}
    </CardContent></Card>
    <ExistingVendorCommentsDialog
      open={!!commentsFor}
      onOpenChange={(open) => { if (!open) setCommentsFor(null); }}
      revalidationId={commentsFor}
      vendorName={commentsRecord?.vendor_name}
      referenceNumber={commentsRecord?.reference_number}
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
function Workbench({ id }: { id: string }) {
  const client = useQueryClient();
  const [comments, setComments] = useState('');
  const [sapReference, setSapReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [fields, setFields] = useState<Field[]>([]);
  const [notice, setNotice] = useState('');
  const [downloadError, setDownloadError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const query = useQuery({ queryKey: ['existing-vendor-reconciliation', 'compare', id], retry: false, refetchOnWindowFocus: false, queryFn: async () => {
    const result = await request<Detail>('compare', { id });
    if (!result.revalidation || result.revalidation.id !== id || !Array.isArray(result.documents) || !Array.isArray(result.events)) throw new Error('Invalid Detail Response');
    return result;
  } });
  const mutation = useMutation({ mutationFn: ({ action, payload }: { action: Action; payload?: Record<string, unknown> }) => request(action, { id, ...payload }), onSuccess: async (_, variables) => {
    setNotice(variables.action === 'decision' && variables.payload?.decision === 'accept_vendor' && ['account_number', 'ifsc_code'].includes(String(variables.payload.field)) ? 'Bank Change Submitted. Pending Independent Second Review; Only Server Approval Can Resolve It.' : 'Action Saved. Review The Updated Record Before Continuing.');
    setComments(''); setFields([]); setConfirmed(false); setSapReference('');
    await client.invalidateQueries({ queryKey: ['existing-vendor-reconciliation'] });
  } });
  const integration = useMutation({
    mutationFn: async (kind: 'sap' | 'dms') => {
      const { data, error } = await supabase.functions.invoke(`sync-existing-vendor-${kind}`, { body: { id } });
      let responseData = data;
      if (error && !responseData) { try { responseData = await (error as any).context?.clone?.().json(); } catch { /* fallback below */ } }
      if (error || responseData?.error) throw new Error(responseData?.error || error?.message || 'Synchronization failed.');
      return responseData;
    },
    onSuccess: async (_, kind) => {
      setNotice(kind === 'sap' ? 'SAP confirmed the existing-vendor update successfully.' : 'SAP confirmed all replacement documents were created successfully.');
      await client.invalidateQueries({ queryKey: ['existing-vendor-reconciliation'] });
    },
  });
  const busy = mutation.isPending || integration.isPending || query.isFetching;
  const run = (action: Action, payload: Record<string, unknown> = {}) => { setNotice(''); mutation.mutate({ action, payload }); };
  async function download(doc: Document) {
    setDownloading(true); setDownloadError(false);
    try {
      const { data, error } = await supabase.storage.from('existing-vendor-documents').createSignedUrl(doc.file_path, 60, { download: true });
      if (error || !data?.signedUrl) throw new Error('Download Failed');
      const anchor = document.createElement('a'); anchor.href = data.signedUrl; anchor.rel = 'noopener noreferrer'; anchor.target = '_blank'; anchor.click();
    } catch { setDownloadError(true); } finally { setDownloading(false); }
  }
  if (query.isPending) return <ApiLoader label="Loading Vendor Comparison…" />;
  if (query.isError || !query.data) return <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 space-y-3"><h2 className="font-semibold">Unable to compare with live SAP</h2><p>{(query.error as Error)?.message || 'SAP details could not be loaded.'}</p><p className="text-sm text-muted-foreground">No comparison is shown from cached or incomplete SAP data.</p><Button variant="outline" onClick={() => void query.refetch()}>Try Again</Button></div>;
  const { revalidation: r, documents, events } = query.data;
  const readiness = reconciliationReadiness(r);
  const commentsReady = comments.trim().length > 0;
  const comparisons = FIELDS.map(field => compareField(r, field));
  const resolvedCount = comparisons.filter(row => row.resolved).length;
  const stats = [
    { label: 'Matched', count: comparisons.filter(row => row.result === 'match').length, icon: CheckCircle2 },
    { label: 'Differences', count: comparisons.filter(row => ['sap_mismatch', 'change_detected'].includes(row.result)).length, icon: GitCompareArrows },
    { label: 'Not Verified', count: comparisons.filter(row => row.result === 'not_verified').length, icon: AlertCircle },
    { label: 'Resolved', count: resolvedCount, icon: ShieldCheck },
  ];
  return <section aria-label="Vendor Reconciliation Detail" className="space-y-4">
    <Card className="border-primary/20"><CardContent className="p-6 space-y-4">
      <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Existing Vendor · SAP & KYC Comparison</p><h1 className="text-2xl font-semibold mt-2">{r.vendor_name || 'Vendor Review'}</h1></div><Badge variant="outline" className="self-start">{statusLabel(r.status)}</Badge></div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm"><span>SAP Vendor Code: <strong>{r.sap_vendor_code || '—'}</strong></span><span>BP Number: <strong>{r.bp_number || '—'}</strong></span><span>Reference: <strong>{r.reference_number || '—'}</strong></span><span>Live SAP fetched: <strong>{query.data.sapFetchedAt ? formatDateTime(query.data.sapFetchedAt) : '—'}</strong></span></div>
    </CardContent></Card>
    {query.data.sapWarning && <p role="status" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">{query.data.sapWarning}</p>}
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{stats.map(stat => <Card key={stat.label}><CardContent className="p-5 flex items-center justify-between"><div><p className="text-sm text-muted-foreground">{stat.label}</p><p className="text-3xl font-semibold mt-1">{stat.count}<span className="text-sm text-muted-foreground font-normal"> / {FIELDS.length}</span></p></div><stat.icon className="h-7 w-7 text-primary" /></CardContent></Card>)}</div>
    <div className="rounded-lg border bg-card p-4 space-y-2"><div className="flex justify-between text-sm"><span>Review resolution</span><strong>{resolvedCount} of {FIELDS.length} fields resolved</strong></div><Progress value={resolvedCount / FIELDS.length * 100} /><p className="text-xs text-muted-foreground">Resolved does not mean KYC verified. Clarifications: {comparisons.filter(row => row.result === 'clarification_requested').length}. Existing review rules remain in effect.</p></div>
    <p className="text-sm text-muted-foreground">Bank Values Are Masked. Accepting A Bank Account Or IFSC Change Requires Server-Enforced Maker–Checker Approval By An Independent Reviewer. Automated SAP And DMS Actions Run Only After Their Required Review State And Explicit SAP Confirmation.</p>
    {mutation.isError && <p role="alert" className="text-destructive">{(mutation.error as Error)?.message || 'Action failed. Refresh the record before retrying.'}</p>}
    {integration.isError && <p role="alert" className="text-destructive">{(integration.error as Error)?.message || 'Synchronization failed.'}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => void query.refetch()}>Refresh Comparison</Button><Button variant="outline" disabled={busy || !readiness.editable} onClick={() => run('refresh_sap')}>Refresh SAP Snapshot</Button></div>
    <p className="text-sm text-muted-foreground">Snapshot refresh replaces the current SAP comparison values and clears prior decisions so they must be reviewed again.</p>
    <Card><CardHeader><CardTitle>Field Comparison</CardTitle><p className="text-sm text-muted-foreground">Compare the invitation baseline, live SAP details, vendor submission and saved KYC verification. Differences are highlighted; missing values are never treated as verified.</p></CardHeader><CardContent><div className="overflow-x-auto">
      <Table><TableHeader><TableRow>{['Field', 'SAP At Invitation', 'Current SAP', 'Vendor Submitted', 'KYC Verified', 'Result', 'Action'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{FIELDS.map(field => {
        const row = compareField(r, field); const kyc = kycValue(r, field);
        return <TableRow key={field} className={!row.resolved ? "bg-destructive/5" : row.result === "match" ? "bg-success/5" : ""}><TableCell className="font-medium">{LABELS[field]}</TableCell>{[sourceValue(r.sap_master_snapshot, field), sourceValue(r.current_sap_snapshot, field), sourceValue(r.vendor_submitted_data, field)].map((v, i) => <TableCell key={i}>{displayValue(field, v)}</TableCell>)}<TableCell>{kyc.verified ? displayValue(field, kyc.value) : 'Not Verified'}</TableCell><TableCell><Badge variant={row.result === "match" ? "default" : !row.resolved ? "destructive" : "secondary"}>{humanize(row.result)}</Badge><p className="text-xs text-muted-foreground">{row.resolved ? 'Resolved' : 'Resolution Required'}</p>{row.decision && <p className="text-xs">{row.decision.decision === 'accept_vendor' ? 'Accept Vendor' : 'Retain SAP'}{row.decision.status === 'confirmed' ? ' — Confirmed' : ['account_number', 'ifsc_code'].includes(field) && row.decision.decision === 'accept_vendor' ? ' — Pending Second Review' : ''}</p>}</TableCell><TableCell><div className="flex min-w-40 flex-col gap-2"><Button size="sm" variant="outline" disabled={busy || !readiness.editable || !commentsReady} aria-label={`Accept Vendor ${LABELS[field]}`} onClick={() => run('decision', { field, decision: 'accept_vendor', comment: comments.trim() })}>Accept Vendor</Button><Button size="sm" variant="outline" disabled={busy || !readiness.editable || !commentsReady} aria-label={`Retain SAP ${LABELS[field]}`} onClick={() => run('decision', { field, decision: 'retain_sap', comment: comments.trim() })}>Retain SAP</Button><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fields.includes(field)} disabled={busy || !readiness.editable} onChange={e => setFields(previous => e.target.checked ? [...previous, field] : previous.filter(f => f !== field))} /><span>Clarify<span className="sr-only"> {LABELS[field]}</span></span></label></div></TableCell></TableRow>;
      })}</TableBody></Table></div>
    </CardContent></Card>
    <SapAdditionalDetails record={r} />
    <Card><CardHeader><CardTitle>Review Actions</CardTitle></CardHeader><CardContent className="space-y-4">
      <label className="block space-y-2"><span>Comments (Required For Review Actions)</span><Textarea value={comments} onChange={e => setComments(e.target.value)} maxLength={4000} disabled={busy} /></label><p className="text-sm text-muted-foreground">Do Not Include Bank Account Numbers Or IFSC Values In Comments.</p>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || !readiness.editable || !commentsReady || !fields.length} onClick={() => run('clarify', { fields, comments: comments.trim() })}>Request Clarification</Button><Button disabled={busy || !readiness.ready || !commentsReady || fields.length > 0} onClick={() => run('reconcile', { comments: comments.trim() })}>Reconcile</Button></div>
      <p role="status" className="text-sm text-muted-foreground">{readiness.unresolved.length ? `Resolve: ${readiness.unresolved.map(f => LABELS[f]).join(', ')}.` : readiness.editable ? 'All Fields Resolved.' : 'This Status Does Not Allow Reconciliation.'}</p>
      {r.status === 'reconciled' && <Button variant="outline" disabled={busy} onClick={() => integration.mutate('sap')}>Run Automated SAP Update</Button>}
      {r.status === 'synced_to_sap' && <Button variant="outline" disabled={busy} onClick={() => integration.mutate('dms')}>Sync Replacement Documents To DMS</Button>}
      <fieldset disabled={busy || r.status !== 'reconciled'} className="space-y-3 rounded-md border p-4"><legend>Manual SAP Sync Confirmation</legend><p className="text-sm text-muted-foreground">Available After Reconciliation. Confirm Only After The SAP Update Has Been Completed Outside This Portal.</p><label className="block space-y-2"><span>SAP Reference (Required)</span><Input value={sapReference} maxLength={200} onChange={e => setSapReference(e.target.value)} /></label><label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>I Confirm The Manual SAP Update Is Complete</span></label><Button disabled={!confirmed || !sapReference.trim() || !commentsReady} onClick={() => run('confirm_manual_sync', { sapReference: sapReference.trim(), comments: comments.trim() })}>Confirm Manual Sync</Button></fieldset>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Documents</CardTitle></CardHeader><CardContent className="space-y-2">{downloadError && <p role="alert" className="text-destructive">Download Unavailable. Check Your Access And Try Again.</p>}{!documents.length ? <p>No Documents Available.</p> : <PaginatedRecords items={documents}>{page => <ul className="space-y-2">{page.map(doc => <li key={doc.id}><Button variant="outline" disabled={downloading} onClick={() => void download(doc)}>Download {['pan', 'gst', 'msme', 'bank'].includes(doc.document_type) ? humanize(doc.document_type) : 'Vendor'} Document{doc.is_current === false ? ' (Previous)' : ''}<span className="sr-only"> {doc.id}</span></Button></li>)}</ul>}</PaginatedRecords>}<p className="text-sm text-muted-foreground">Authorized Download Links Expire After 60 Seconds.</p></CardContent></Card>
    <Card><CardHeader><CardTitle>Event Timeline</CardTitle></CardHeader><CardContent>{!events.length ? <p>No Events Recorded.</p> : <PaginatedRecords items={[...events].sort((a, b) => b.created_at.localeCompare(a.created_at))}>{page => <ol className="space-y-3">{page.map(event => <li key={event.id} className="border-l-2 border-border pl-4"><p className="font-medium">{eventLabel(event.action)}</p><p className="text-sm text-muted-foreground">{Number.isNaN(Date.parse(event.created_at)) ? 'Date Unavailable' : formatDateTime(event.created_at)}</p>{event.to_status && <p className="text-sm">{event.from_status ? `${statusLabel(event.from_status)} → ` : ''}{statusLabel(event.to_status)}</p>}</li>)}</ol>}</PaginatedRecords>}<p className="mt-3 text-sm text-muted-foreground">Free-Text Event Details Are Hidden To Protect Bank Information.</p></CardContent></Card>
  </section>;
}

function SapAdditionalDetails({ record }: { record: Revalidation }) {
  const sap = record.current_sap_snapshot || {};
  const vendor = record.vendor_submitted_data || {};
  const rows = [
    ['Email', sap.email, vendor.address?.registeredEmail || vendor.international?.company?.email1 || vendor.email || vendor.contact?.ceoEmail],
    ['Phone', sap.phone, vendor.address?.registeredPhone || vendor.international?.company?.contact1 || vendor.phone || vendor.contact?.ceoPhone],
    ['Address', sap.address, [vendor.address?.registeredAddress, vendor.address?.registeredAddressLine2, vendor.address?.registeredAddressLine3, vendor.address?.registeredAddressLine4].filter(Boolean).join(', ') || vendor.international?.company?.addressLine1],
    ['City', sap.city, vendor.address?.registeredCity || vendor.international?.company?.city || vendor.city],
    ['Postal Code', sap.postal_code, vendor.address?.registeredPincode || vendor.postal_code],
    ['State / Region Code', sap.region, vendor.organization?.state || vendor.region],
    ['Country', sap.country, vendor.organization?.country || vendor.country],
    ['Account Holder Name', sap.account_holder_name, vendor.bank?.accountHolderName || vendor.account_holder_name],
    ['MSME Category', sap.msme_category, vendor.msme?.category || vendor.msme_category],
    ['Material Group', sap.material_group, vendor.organization?.materialGroupVendor?.join(', ') || vendor.material_group],
    ['Vendor Category', sap.vendor_category, vendor.organization?.vendorCategory?.join(', ') || vendor.vendor_category],
    ['Location Classification', sap.location, vendor.organization?.vendorLocation?.join(', ') || vendor.location],
  ];
  const text = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value).trim() || '—' : '—';
  return <Card><CardHeader><CardTitle>Contact, Address & Classification</CardTitle><p className="text-sm text-muted-foreground">Additional information only. These fields do not change reconciliation or approval requirements. No KYC result is inferred.</p></CardHeader><CardContent><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Field</TableHead><TableHead>Current SAP</TableHead><TableHead>Vendor Submitted</TableHead></TableRow></TableHeader><TableBody>{rows.map(([label, sapValue, vendorValue]) => <TableRow key={String(label)}><TableCell className="font-medium">{label}</TableCell><TableCell className="max-w-sm whitespace-normal break-words">{text(sapValue)}</TableCell><TableCell className="max-w-sm whitespace-normal break-words">{text(vendorValue)}</TableCell></TableRow>)}</TableBody></Table></div></CardContent></Card>;
}
