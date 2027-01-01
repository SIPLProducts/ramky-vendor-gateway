import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useScreenPermissions } from '@/hooks/useScreenPermissions';
import { formatDateTime } from '@/lib/dateFormat';
import { ApiLoader, InlineSpinner } from '@/components/common/ApiLoader';
import { PaginatedRecords } from '@/components/ui/paginated-records';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { CheckCircle2, UserCheck, XCircle } from 'lucide-react';

const STAGES = [
  { key: 'BUYER', label: 'Buyer Approval', permission: 'buyer_approval' },
  { key: 'SCM_MANAGER', label: 'SCM CO', permission: 'scm_manager_approval' },
  { key: 'SCM_HEAD', label: 'SCM Head', permission: 'scm_head_approval' },
  { key: 'FINANCE_1', label: 'Finance 1', permission: 'finance1_approval' },
  { key: 'FINANCE_2', label: 'Finance 2', permission: 'finance2_approval' },
  { key: 'CEO_OFFICE', label: 'CEO Office', permission: 'ceo_approval' },
] as const;
type Stage = typeof STAGES[number]['key'];

export default function ExistingVendorApprovals() {
  const { can, loading: permissionsLoading } = useScreenPermissions();
  const allowedStages = STAGES.filter((stage) => can(stage.permission));
  const [params, setParams] = useSearchParams();
  const stage = (params.get('stage') || 'BUYER') as Stage;
  const queue = params.get('queue') === 'waiting' ? 'waiting' : 'pending';
  const setStage = (value: Stage) => setParams(prev => { const next = new URLSearchParams(prev); next.set('stage',value); next.set('queue','pending'); return next; });
  const setQueue = (value: string) => setParams(prev => { const next = new URLSearchParams(prev); next.set('queue',value); return next; });
  const [action, setAction] = useState<{ item: any; type: 'approve' | 'reject' } | null>(null);
  const [comments, setComments] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (allowedStages.length && !allowedStages.some((item) => item.key === stage)) setStage(allowedStages[0].key);
  }, [permissionsLoading, allowedStages.map((item) => item.key).join(',')]);

  const query = useQuery({
    queryKey: ['existing-vendor-approvals', stage],
    enabled: allowedStages.some((item) => item.key === stage),
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('list-existing-vendor-approvals', { body: { stage } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data?.items ?? [];
    },
  });

  const pendingItems = (query.data ?? []).filter((item: any) => item.queue === 'pending');
  const waitingItems = (query.data ?? []).filter((item: any) => item.queue === 'waiting');
  const visibleItems = queue === 'pending' ? pendingItems : waitingItems;

  const mutation = useMutation({
    mutationFn: async () => {
      if (!action || !comments.trim()) throw new Error('Comments are mandatory for approval and rejection.');
      const { data, error } = await supabase.functions.invoke('process-existing-vendor-approval', { body: { id: action.item.id, stage, action: action.type, comments: comments.trim() } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      toast({ title: action?.type === 'approve' ? 'Existing Vendor Approved' : 'Existing Vendor Rejected' });
      setAction(null); setComments('');
      queryClient.invalidateQueries({ queryKey: ['existing-vendor-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['existing-vendor-reconciliation'] });
    },
    onError: (error: any) => toast({ title: 'Approval Action Failed', description: error.message, variant: 'destructive' }),
  });

  if (permissionsLoading) return <ApiLoader label="Loading Approval Permissions…" />;
  if (!allowedStages.length) return <Alert><AlertDescription>You do not have an approval-stage permission for Existing Vendor Revalidation.</AlertDescription></Alert>;

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-semibold flex items-center gap-2"><UserCheck className="h-6 w-6" />Existing Vendor Approvals</h1><p className="text-sm text-muted-foreground mt-1">Standard Approval revalidations use the same buyer, company and stage permissions as new vendors.</p></div>
    <Tabs value={stage} onValueChange={(value) => setStage(value as Stage)}><TabsList className="flex flex-wrap h-auto">{allowedStages.map((item) => <TabsTrigger key={item.key} value={item.key}>{item.label}</TabsTrigger>)}</TabsList></Tabs>
    <Tabs value={queue} onValueChange={setQueue}><TabsList><TabsTrigger value="pending">Pending Approvals ({pendingItems.length})</TabsTrigger><TabsTrigger value="waiting">Waiting for Previous Approval ({waitingItems.length})</TabsTrigger></TabsList></Tabs>
    <Card><CardHeader><CardTitle>{STAGES.find((item) => item.key === stage)?.label}</CardTitle><CardDescription>{queue === 'pending' ? 'Existing-vendor applications currently pending your action' : 'Earlier approval stages must finish before you can act'}</CardDescription></CardHeader><CardContent>
      {query.isLoading ? <ApiLoader label="Loading Existing Vendor Approvals…" /> : query.isError ? <Alert variant="destructive"><AlertDescription>{(query.error as Error).message}<Button variant="link" onClick={() => query.refetch()}>Retry</Button></AlertDescription></Alert> : visibleItems.length === 0 ? <p className="text-center text-muted-foreground py-8">{queue === 'pending' ? 'No Existing Vendors Are Pending Your Approval.' : 'No Existing Vendors Are Waiting for Previous Approval.'}</p> : <PaginatedRecords items={visibleItems} resetKey={`${stage}-${queue}`}>{(items) => <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Existing Vendor Ref Number</TableHead><TableHead>SAP Vendor Code</TableHead><TableHead>BP Number</TableHead><TableHead>Vendor Name</TableHead><TableHead>Approval Route</TableHead><TableHead>Submitted</TableHead><TableHead>{queue === 'waiting' ? 'Waiting For' : 'Actions'}</TableHead></TableRow></TableHeader><TableBody>{items.map((item: any) => <TableRow key={item.id}><TableCell>{item.existing_vendor_ref_number || '—'}</TableCell><TableCell className="font-medium">{item.sap_vendor_code}</TableCell><TableCell>{item.bp_number || '—'}</TableCell><TableCell>{item.vendor_name || '—'}</TableCell><TableCell><Badge variant="outline">Standard Approval</Badge></TableCell><TableCell>{item.submitted_at ? formatDateTime(item.submitted_at) : '—'}</TableCell><TableCell>{queue === 'waiting' ? <Badge variant="secondary">{STAGES.find(s => s.key === item.waiting_for)?.label || item.waiting_for}</Badge> : <div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => { setComments(''); setAction({ item, type: 'reject' }); }}><XCircle className="h-4 w-4 mr-1" />Reject</Button><Button size="sm" onClick={() => { setComments(''); setAction({ item, type: 'approve' }); }}><CheckCircle2 className="h-4 w-4 mr-1" />Approve</Button></div>}</TableCell></TableRow>)}</TableBody></Table></div>}</PaginatedRecords>}
    </CardContent></Card>
    <Dialog open={!!action} onOpenChange={(open) => { if (!open && !mutation.isPending) setAction(null); }}><DialogContent><DialogHeader><DialogTitle>{action?.type === 'approve' ? 'Approve' : 'Reject'} Existing Vendor</DialogTitle><DialogDescription>{action?.item.vendor_name} · SAP Vendor Code {action?.item.sap_vendor_code}. Comments are mandatory.</DialogDescription></DialogHeader><Textarea value={comments} onChange={(event) => setComments(event.target.value)} maxLength={4000} placeholder="Enter Approval Or Rejection Comments" /><DialogFooter><Button variant="outline" onClick={() => setAction(null)}>Cancel</Button><Button variant={action?.type === 'reject' ? 'destructive' : 'default'} disabled={!comments.trim() || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending && <InlineSpinner className="mr-2" />}Confirm {action?.type === 'approve' ? 'Approval' : 'Rejection'}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
