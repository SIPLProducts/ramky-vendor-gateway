import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { readInBatches } from '@/lib/batchedQuery';
import { formatDateTime } from '@/lib/dateFormat';
import { ApiLoader } from '@/components/common/ApiLoader';
import { PaginatedRecords } from '@/components/ui/paginated-records';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Activity, Clock, Search, User } from 'lucide-react';

export function ExistingVendorAuditLogs() {
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['existing-vendor-audit-events'],
    queryFn: async () => {
      const { data: events, error } = await supabase.from('existing_vendor_revalidation_events').select('id,revalidation_id,action,from_status,to_status,stage,comments,details,acted_by,created_at').order('created_at', { ascending: false }).limit(2000);
      if (error) throw error;
      const ids = [...new Set((events ?? []).map((event) => event.revalidation_id))];
      const records = ids.length ? await readInBatches<any>(ids, async (batch, from, to) => await supabase.from('existing_vendor_revalidations').select('id,vendor_name,sap_vendor_code,bp_number,tenant_id').in('id', batch).range(from, to)) : [];
      const byId = new Map(records.map((record) => [record.id, record]));
      return (events ?? []).map((event) => ({ ...event, revalidation: byId.get(event.revalidation_id) }));
    },
  });
  const filtered = useMemo(() => (query.data ?? []).filter((event) => `${event.action} ${event.comments || ''} ${event.revalidation?.vendor_name || ''} ${event.revalidation?.sap_vendor_code || ''} ${event.revalidation?.bp_number || ''}`.toLowerCase().includes(search.toLowerCase())), [query.data, search]);

  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5" />Existing Vendor Activity Timeline</CardTitle><div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search Action, Vendor, SAP Code Or Comments" value={search} onChange={(event) => setSearch(event.target.value)} /></div></CardHeader><CardContent>
    {query.isLoading ? <ApiLoader label="Loading Existing Vendor Audit History…" /> : query.isError ? <Alert variant="destructive"><AlertDescription>{(query.error as Error).message}</AlertDescription></Alert> : !filtered.length ? <p className="text-center text-muted-foreground py-10">No Existing Vendor Audit Events Found.</p> : <PaginatedRecords items={filtered} resetKey={search}>{(events) => <div className="space-y-4">{events.map((event) => <div key={event.id} className="flex items-start gap-4 p-4 border rounded-lg"><div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center"><User className="h-5 w-5 text-primary" /></div><div className="flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="secondary">{event.action.replace(/_/g, ' ')}</Badge>{event.stage && <Badge variant="outline">{event.stage}</Badge>}</div><p className="font-medium mt-2">{event.revalidation?.vendor_name || 'Existing Vendor'} · {event.revalidation?.sap_vendor_code || event.revalidation_id.slice(0, 8)}</p>{event.comments && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{event.comments}</p>}{event.from_status && <p className="text-xs mt-1">{event.from_status.replace(/_/g, ' ')} → {event.to_status?.replace(/_/g, ' ')}</p>}<div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{formatDateTime(event.created_at)}</div></div></div>)}</div>}</PaginatedRecords>}
    <p className="text-xs text-muted-foreground mt-4">Raw integration payloads are not shown in this audit view, protecting bank and document data.</p>
  </CardContent></Card>;
}
