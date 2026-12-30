import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useScreenPermissions } from '@/hooks/useScreenPermissions';
import { RemotePaginatedRecords } from '@/components/ui/paginated-records';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ApiLoader } from '@/components/common/ApiLoader';
import { ExistingVendorReviewWorkbench } from './ExistingVendorReconciliation';
import { formatDateTime } from '@/lib/dateFormat';
import { ArrowLeft, Eye, FileSpreadsheet, RefreshCw, Search } from 'lucide-react';
import { CompactActionButton, CompactName } from '@/components/existing-vendor/CompactActionButton';
import { SUMMARY_COLUMNS, applyExistingVendorFilters, loadExportSummaries, loadExportDetails } from '@/lib/existingVendorExport';

export default function AllExistingVendors() {
  const permissions = useScreenPermissions();
  const exportingRef = useRef(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [exportFailed, setExportFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const previewId = params.get('view');
  const closePreview = () => setParams(previous => { const next = new URLSearchParams(previous); next.delete('view'); next.delete('tab'); return next; });
  const search = params.get('search') || '';
  const verification = ['Verified', 'Pending'].includes(params.get('verification') || '') ? params.get('verification')! : '';
  const overall = ['Pending Review', 'Pending DMS', 'Completed'].includes(params.get('overall') || '') ? params.get('overall')! : '';
  const dms = ['Synced', 'Pending'].includes(params.get('dms') || '') ? params.get('dms')! : '';
  const filters = { search, verification, overall, dms };
  const exportExcel = async () => {
    if (exportingRef.current || !permissions.can('existing_vendors')) return;
    exportingRef.current = true; setExporting(true); setExportFailed(false); setExportMessage('Preparing all matching vendors…');
    try {
      const summaries = await loadExportSummaries(async (from, to) => {
        const request = supabase.from('existing_vendor_review_summary').select(SUMMARY_COLUMNS, { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to);
        return await applyExistingVendorFilters(request, filters);
      });
      if (!summaries.length) { setExportMessage('No Existing Vendors match these filters. No file was downloaded.'); return; }
      const details = await loadExportDetails(summaries, async id => {
        const { data, error } = await supabase.functions.invoke('manage-existing-vendor-reconciliation', { body: { action: 'detail', id } });
        if (error || data?.error || data?.success === false) throw new Error('Unable to load saved details.');
        return data?.revalidation;
      }, (done, total) => setExportMessage(`Loading saved vendor data: ${done} of ${total}…`));
      setExportMessage('Creating Excel with the Ramky logo…');
      const { downloadExistingVendorExcel } = await import('@/lib/existingVendorExcel');
      await downloadExistingVendorExcel(summaries, details);
      setExportMessage(`Excel downloaded with ${summaries.length} vendors.`);
    } catch (error) {
      setExportFailed(true); setExportMessage(error instanceof Error ? error.message : 'Unable to export Excel. No file was downloaded. Please try again.');
    } finally { exportingRef.current = false; setExporting(false); }
  };
  const pageSize = [10, 20, 30, 50].includes(Number(params.get('size'))) ? Number(params.get('size')) : 10;
  const requestedPage = Number(params.get('page'));
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage || 1)) : 1;
  const change = (key: string, value: string) => setParams(previous => {
    const next = new URLSearchParams(previous); value ? next.set(key, value) : next.delete(key);
    if (key !== 'page') next.delete('page'); return next;
  });
  const query = useQuery({ queryKey: ['all-existing-vendors', search, verification, overall, dms, page, pageSize], enabled: !previewId && !permissions.loading && permissions.can('existing_vendors'), queryFn: async () => {
    const start = (page - 1) * pageSize;
    let rows: any[] = []; let total = 0;
    // Advance by returned rows, not requested size: a lower Data API cap must not hide records.
    do {
      let request = supabase.from('existing_vendor_review_summary').select(SUMMARY_COLUMNS, { count: 'exact' })
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start + rows.length, start + pageSize - 1);
      request = applyExistingVendorFilters(request, filters);
      const { data, error, count } = await request;
      if (error) throw error;
      total = count ?? 0;
      if (!data?.length) break;
      rows = [...rows, ...data];
    } while (rows.length < pageSize && start + rows.length < total);
    return { rows, total };
  } });
  useEffect(() => {
    if (query.data && page > Math.max(1, Math.ceil(query.data.total / pageSize))) change('page', String(Math.max(1, Math.ceil(query.data.total / pageSize))));
  }, [query.data?.total, page, pageSize]);
  if (permissions.loading) return <ApiLoader label="Loading screen access…" />;
  if (!permissions.can('existing_vendors')) return <main className="p-6"><p role="alert">You do not have access to All Existing Vendor.</p></main>;
  if (previewId) return <main className="existing-vendor-compact space-y-3"><Button variant="outline" onClick={closePreview}><ArrowLeft className="h-4 w-4" />Back to All Existing Vendor</Button>{/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(previewId) ? <ExistingVendorReviewWorkbench key={previewId} id={previewId} readOnly /> : <p role="alert">Invalid Vendor Preview Link.</p>}</main>;
  return <main className="existing-vendor-compact space-y-3">
    <header><h1 className="text-2xl font-semibold">All Existing Vendor</h1><p className="text-muted-foreground">Vendor Data, DMS and overall completion statuses for Existing Vendor records you can access.</p></header>
    <Card><CardHeader className="existing-vendor-card-header"><div className="existing-vendor-toolbar"><CardTitle>Existing Vendors</CardTitle><div className="flex items-center gap-2"><Button variant="outline" data-existing-action="download" disabled={exporting || query.isPending || query.isError} onClick={() => void exportExcel()}><FileSpreadsheet aria-hidden="true" className="h-4 w-4" />{exporting ? 'Exporting…' : 'Export Excel'}</Button><CompactActionButton label="Refresh Existing Vendors" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /></CompactActionButton></div></div></CardHeader><CardContent className="space-y-3">
      {exportMessage && <p role={exportFailed ? 'alert' : 'status'} className={exportFailed ? 'text-destructive' : 'text-muted-foreground'}>{exportMessage}</p>}
      <div className="existing-vendor-filters">
        <label className="space-y-1"><span className="text-xs">Search Existing Vendors</span><div className="existing-vendor-search"><Search aria-hidden="true" className="h-4 w-4 text-muted-foreground" /><Input value={search} onChange={e => change('search', e.target.value)} placeholder="Reference, vendor name or SAP code" /></div></label>
        <StatusFilter label="Vendor Data Status" value={verification} options={['Verified', 'Pending']} onChange={value => change('verification', value)} />
        <StatusFilter label="DMS Status" value={dms} options={['Synced', 'Pending']} onChange={value => change('dms', value)} />
        <StatusFilter label="Overall Status" value={overall} options={['Pending Review', 'Pending DMS', 'Completed']} onChange={value => change('overall', value)} />
      </div>
      {query.isPending ? <ApiLoader label="Loading Existing Vendors…" /> : query.isError ? <div role="alert"><p>Unable to load Existing Vendors. Check your access and try again.</p><Button variant="outline" onClick={() => void query.refetch()}>Try Again</Button></div> : <>
        <RemotePaginatedRecords items={query.data.rows} totalItems={query.data.total} page={page} pageSize={pageSize} onPageChange={n => change('page', String(n))} onPageSizeChange={n => change('size', String(n))}>{rows => <div className="overflow-x-auto rounded-md border"><Table className="existing-vendor-list-table"><TableHeader><TableRow>{['Reference Number', 'Existing Vendor Ref Number', 'SAP Vendor Code', 'Vendor Name', 'Company', 'Submitted Date', 'Vendor Data', 'DMS', 'Overall Status', 'Actions'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{!rows.length ? <TableRow><TableCell colSpan={10}>No Existing Vendors match these filters.</TableCell></TableRow> : rows.map(r => <TableRow key={r.id}>
          <TableCell className="font-mono">{r.reference_number || 'Not submitted'}</TableCell><TableCell className="font-mono">{r.existing_vendor_ref_number || 'Not submitted'}</TableCell><TableCell>{r.sap_vendor_code}</TableCell><TableCell className="existing-vendor-name font-medium"><CompactName value={r.vendor_name || 'Unnamed Vendor'} /></TableCell><TableCell><CompactName value={r.buyer_company || '—'} /></TableCell><TableCell>{r.submitted_at ? formatDateTime(r.submitted_at) : '—'}</TableCell>
          <TableCell><Badge variant={r.verification_status === 'Verified' ? 'default' : 'secondary'}>{r.verification_status}</Badge></TableCell><TableCell><Badge variant="outline">{r.dms_status}</Badge></TableCell><TableCell><Badge variant={r.overall_status === 'Completed' ? 'default' : r.overall_status === 'Pending DMS' ? 'secondary' : 'outline'}>{r.overall_status}</Badge></TableCell>
          <TableCell><div className="flex gap-2"><CompactActionButton label="View Details" aria-label={`View Details ${r.vendor_name}`} onClick={() => setParams(previous => { const next = new URLSearchParams(previous); next.set('view', r.id); next.delete('tab'); return next; })}><Eye className="h-4 w-4" /></CompactActionButton></div></TableCell>
        </TableRow>)}</TableBody></Table></div>}</RemotePaginatedRecords>
      </>}
    </CardContent></Card>
  </main>;
}

function StatusFilter({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <div className="space-y-1"><span className="text-xs">{label}</span><Select value={value || 'all'} onValueChange={next => onChange(next === 'all' ? '' : next)}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem>{options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent></Select></div>;
}
