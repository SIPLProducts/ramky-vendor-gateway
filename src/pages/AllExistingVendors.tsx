import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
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
import { ArrowLeft, Eye, RefreshCw, Search } from 'lucide-react';
import { CompactActionButton, CompactName } from '@/components/existing-vendor/CompactActionButton';

export default function AllExistingVendors() {
  const permissions = useScreenPermissions();
  const [params, setParams] = useSearchParams();
  const previewId = params.get('view');
  const closePreview = () => setParams(previous => { const next = new URLSearchParams(previous); next.delete('view'); next.delete('tab'); return next; });
  const search = params.get('search') || '';
  const verification = ['Verified', 'Pending'].includes(params.get('verification') || '') ? params.get('verification')! : '';
  const overall = ['Pending Review', 'Pending DMS', 'Completed'].includes(params.get('overall') || '') ? params.get('overall')! : '';
  const dms = ['Synced', 'Pending'].includes(params.get('dms') || '') ? params.get('dms')! : '';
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
      let request = supabase.from('existing_vendor_review_summary').select('id,tenant_id,sap_vendor_code,bp_number,vendor_name,existing_vendor_code,existing_vendor_name,reference_number,status,created_at,updated_at,submitted_at,verification_status,acknowledged_at,acknowledged_by,acknowledgement_remark,dms_status,overall_status,buyer_company', { count: 'exact' })
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start + rows.length, start + pageSize - 1);
      const safe = search.trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').slice(0, 100).replace(/[_%]/g, '');
      if (safe) request = request.or(`reference_number.ilike.%${safe}%,vendor_name.ilike.%${safe}%,sap_vendor_code.ilike.%${safe}%`);
      if (verification) request = request.eq('verification_status', verification);
      if (overall) request = request.eq('overall_status', overall);
      if (dms) request = request.eq('dms_status', dms);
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
    <Card><CardHeader className="existing-vendor-card-header"><div className="existing-vendor-toolbar"><CardTitle>Existing Vendors</CardTitle><CompactActionButton label="Refresh Existing Vendors" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /></CompactActionButton></div></CardHeader><CardContent className="space-y-3">
      <div className="existing-vendor-filters">
        <label className="space-y-1"><span className="text-xs">Search Existing Vendors</span><div className="existing-vendor-search"><Search aria-hidden="true" className="h-4 w-4 text-muted-foreground" /><Input value={search} onChange={e => change('search', e.target.value)} placeholder="Reference, vendor name or SAP code" /></div></label>
        <StatusFilter label="Vendor Data Status" value={verification} options={['Verified', 'Pending']} onChange={value => change('verification', value)} />
        <StatusFilter label="DMS Status" value={dms} options={['Synced', 'Pending']} onChange={value => change('dms', value)} />
        <StatusFilter label="Overall Status" value={overall} options={['Pending Review', 'Pending DMS', 'Completed']} onChange={value => change('overall', value)} />
      </div>
      {query.isPending ? <ApiLoader label="Loading Existing Vendors…" /> : query.isError ? <div role="alert"><p>Unable to load Existing Vendors. Check your access and try again.</p><Button variant="outline" onClick={() => void query.refetch()}>Try Again</Button></div> : <>
        <RemotePaginatedRecords items={query.data.rows} totalItems={query.data.total} page={page} pageSize={pageSize} onPageChange={n => change('page', String(n))} onPageSizeChange={n => change('size', String(n))}>{rows => <div className="overflow-x-auto rounded-md border"><Table className="existing-vendor-list-table"><TableHeader><TableRow>{['Reference', 'SAP Vendor Code', 'Vendor Name', 'Company', 'Submitted Date', 'Vendor Data', 'DMS', 'Overall Status', 'Actions'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{!rows.length ? <TableRow><TableCell colSpan={9}>No Existing Vendors match these filters.</TableCell></TableRow> : rows.map(r => <TableRow key={r.id}>
          <TableCell className="font-mono">{r.reference_number || 'Not submitted'}</TableCell><TableCell>{r.sap_vendor_code}</TableCell><TableCell className="existing-vendor-name font-medium"><CompactName value={r.vendor_name || 'Unnamed Vendor'} /></TableCell><TableCell><CompactName value={r.buyer_company || '—'} /></TableCell><TableCell>{r.submitted_at ? formatDateTime(r.submitted_at) : '—'}</TableCell>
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
