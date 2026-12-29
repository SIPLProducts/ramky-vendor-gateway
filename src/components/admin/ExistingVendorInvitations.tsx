import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { readInBatches } from '@/lib/batchedQuery';
import { functionErrorMessage } from '@/lib/functionErrors';
import { formatDate } from '@/lib/dateFormat';
import { ApiLoader, InlineSpinner } from '@/components/common/ApiLoader';
import { PaginatedRecords } from '@/components/ui/paginated-records';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TenantCombobox } from '@/components/admin/TenantCombobox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Building2, Copy, Mail, Search, Send, XCircle } from 'lucide-react';
import Swal from 'sweetalert2';

type Tenant = { id: string; name: string; code?: string };
type Props = {
  allowedTenants: Tenant[];
  activeTenantId: string | null;
  defaultTenantId: string;
  dialogMode: 'invite' | 'on_behalf';
  dialogOpen: boolean;
  onDialogOpenChange: (open: boolean) => void;
};

const statusLabel = (status?: string) => String(status || 'invited').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function ExistingVendorInvitations({ allowedTenants, activeTenantId, defaultTenantId, dialogMode, dialogOpen, onDialogOpenChange }: Props) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const onBehalf = dialogMode === 'on_behalf';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tenantId, setTenantId] = useState(defaultTenantId);
  const [sapVendorCode, setSapVendorCode] = useState('');
  const [master, setMaster] = useState<any>(null);
  const [lookupWarning, setLookupWarning] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [expiryDays, setExpiryDays] = useState('14');
  const [approvalMode, setApprovalMode] = useState('direct_reconciliation');

  const { data: rows = [], isLoading, error, refetch } = useQuery({
    queryKey: ['existing-vendor-invitations', activeTenantId],
    queryFn: async () => {
      let query = supabase.from('vendor_invitations').select('id,email,token,expires_at,used_at,created_by,created_on_behalf,created_at,vendor_name,phone_number,tenant_id,sap_vendor_code,revalidation_approval_mode,tenants(id,name)').eq('onboarding_type', 'existing_vendor').order('created_at', { ascending: false });
      if (activeTenantId) query = query.eq('tenant_id', activeTenantId);
      const { data: invitations, error: invitationError } = await query;
      if (invitationError) throw invitationError;
      const ids = (invitations ?? []).map((row) => row.id);
      const revalidations = ids.length ? await readInBatches<any>(ids, async (batch, from, to) => await supabase.from('existing_vendor_revalidations').select('id,invitation_id,bp_number,status,current_stage,submitted_at,reconciled_at,synced_to_sap_at,dms_synced_at').in('invitation_id', batch).range(from, to)) : [];
      const byInvitation = new Map(revalidations.map((item) => [item.invitation_id, item]));
      return (invitations ?? []).map((invitation) => ({ ...invitation, revalidation: byInvitation.get(invitation.id) || null }));
    },
  });

  const filtered = useMemo(() => rows.filter((row: any) => {
    const haystack = `${row.vendor_name || ''} ${row.email} ${row.sap_vendor_code} ${row.revalidation?.bp_number || ''}`.toLowerCase();
    return haystack.includes(search.toLowerCase()) && (statusFilter === 'all' || row.revalidation?.status === statusFilter);
  }), [rows, search, statusFilter]);

  const lookup = useMutation({
    mutationFn: async () => {
      if (!sapVendorCode.trim()) throw new Error('Enter the SAP Vendor Code.');
      const { data, error } = await supabase.functions.invoke('manage-existing-vendor-invitations', { body: { action: 'lookup', tenantId, sapVendorCode: sapVendorCode.trim() } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      setMaster({ ...data.record, tenant_id: data.company?.id });
      setTenantId(data.company?.id || '');
      setLookupWarning(data.warning || '');
      setEmail(data.record?.email || '');
    },
    onError: async (error: any) => {
      setMaster(null);
      toast({ title: 'SAP Vendor Lookup Failed', description: await functionErrorMessage(error, undefined, 'SAP vendor lookup failed. Please try again.'), variant: 'destructive' });
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!master || !tenantId) throw new Error('Look up the SAP vendor and resolve an accessible company first.');
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid vendor email address.');
      const { data, error } = await supabase.functions.invoke('manage-existing-vendor-invitations', {
        body: { action: onBehalf ? 'create_on_behalf' : 'create', tenantId, email, phoneNumber, sapVendorCode: sapVendorCode.trim(), approvalMode, expiryDays: onBehalf ? 60 : Number(expiryDays), frontendUrl: window.location.origin },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['existing-vendor-invitations'] });
      onDialogOpenChange(false);
      setMaster(null); setSapVendorCode(''); setEmail(''); setPhoneNumber('');
      if (data.onBehalf) { navigate(`/revalidate-vendor?onBehalfOf=${encodeURIComponent(data.invitation.id)}`); return; }
      toast({ title: data.emailSent ? 'Revalidation Invitation Sent' : 'Invitation Created — Email Not Sent', description: data.emailError || `Invitation created for ${email}.`, variant: data.emailSent ? 'default' : 'destructive' });
    },
    onError: async (error: any) => toast({ title: 'Could Not Create Invitation', description: await functionErrorMessage(error, undefined, 'Could not create the invitation.'), variant: 'destructive' }),
  });

  const action = useMutation({
    mutationFn: async ({ action, invitationId }: { action: 'resend' | 'cancel'; invitationId: string }) => {
      const { data, error } = await supabase.functions.invoke('manage-existing-vendor-invitations', { body: { action, invitationId, expiryDays: 14, frontendUrl: window.location.origin } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['existing-vendor-invitations'] });
      toast({ title: variables.action === 'cancel' ? 'Invitation Cancelled' : data.emailSent ? 'Invitation Resent' : 'Email Not Sent', description: data.error, variant: data.emailSent === false ? 'destructive' : 'default' });
    },
    onError: async (error: any) => toast({ title: 'Invitation Action Failed', description: await functionErrorMessage(error, undefined, 'The invitation action failed.'), variant: 'destructive' }),
  });

  const copyLink = async (token: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/revalidate-vendor?token=${encodeURIComponent(token)}`);
    toast({ title: 'Revalidation Link Copied' });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Existing Vendor Revalidation</CardTitle>
          <CardDescription>SAP vendor KYC invitations, approval routing and reconciliation status</CardDescription>
          <div className="flex flex-col md:flex-row gap-3 pt-3">
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search SAP Code, BP Number, Vendor Or Email" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-full md:w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Statuses</SelectItem>{['invited','draft','in_approval','clarification_pending','reconciliation_pending','under_review','reconciled','synced_to_sap','completed','rejected','cancelled'].map((status) => <SelectItem key={status} value={status}>{statusLabel(status)}</SelectItem>)}</SelectContent></Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? <ApiLoader label="Loading Existing Vendor Invitations…" /> : error ? <Alert variant="destructive"><AlertDescription>{(error as Error).message} <Button variant="link" onClick={() => refetch()}>Retry</Button></AlertDescription></Alert> : filtered.length === 0 ? <p className="text-center text-muted-foreground py-8">No Existing Vendor Invitations Found.</p> : (
            <PaginatedRecords items={filtered} resetKey={`${search}:${statusFilter}`}>{(pageItems) => <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>SAP Vendor Code</TableHead><TableHead>BP Number</TableHead><TableHead>Vendor / Email</TableHead><TableHead>Company</TableHead><TableHead>Approval Route</TableHead><TableHead>Submission / Reconciliation</TableHead><TableHead>Expires</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{pageItems.map((row: any) => <TableRow key={row.id}>
              <TableCell className="font-medium">{row.sap_vendor_code}</TableCell><TableCell>{row.revalidation?.bp_number || '—'}</TableCell><TableCell><div>{row.vendor_name || '—'} {row.created_on_behalf && <Badge variant="outline">On Behalf</Badge>}</div><div className="text-xs text-muted-foreground">{row.email}</div></TableCell><TableCell>{row.tenants?.name || '—'}</TableCell><TableCell><Badge variant="outline">{row.revalidation_approval_mode === 'standard_approval' ? 'Standard Approval' : 'Direct To Reconciliation'}</Badge></TableCell><TableCell><Badge variant="secondary">{statusLabel(row.revalidation?.status)}</Badge></TableCell><TableCell>{formatDate(row.expires_at)}</TableCell><TableCell><div className="flex justify-end gap-1">{row.created_on_behalf && row.created_by === user?.id && ['draft','invited','clarification_pending'].includes(row.revalidation?.status) && new Date(row.expires_at) > new Date() && <Button variant="outline" size="sm" onClick={() => navigate(`/revalidate-vendor?onBehalfOf=${encodeURIComponent(row.id)}`)}>Continue Revalidation</Button>}{!row.created_on_behalf && <Button variant="ghost" size="icon" title="Copy Revalidation Link" onClick={() => copyLink(row.token)}><Copy className="h-4 w-4" /></Button>}{!row.created_on_behalf && !['cancelled','completed'].includes(row.revalidation?.status) && <Button variant="ghost" size="icon" title="Resend Invitation" disabled={action.isPending} onClick={() => action.mutate({ action: 'resend', invitationId: row.id })}><Send className="h-4 w-4" /></Button>}{['invited','draft'].includes(row.revalidation?.status) && <Button variant="ghost" size="icon" title="Cancel Invitation" onClick={async () => { const result = await Swal.fire({ title: 'Cancel This Invitation?', text: 'The vendor will no longer be able to submit this draft.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Cancel Invitation' }); if (result.isConfirmed) action.mutate({ action: 'cancel', invitationId: row.id }); }}><XCircle className="h-4 w-4" /></Button>}</div></TableCell>
            </TableRow>)}</TableBody></Table></div>}</PaginatedRecords>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={onDialogOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{onBehalf ? 'Create Existing Vendor On Behalf' : 'Create Existing Vendor Invitation'}</DialogTitle><DialogDescription>{onBehalf ? 'Complete KYC revalidation on behalf of this vendor. No invitation email will be sent.' : 'Send a secure KYC revalidation invitation to an existing vendor.'}</DialogDescription></DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label>Company</Label>
              <TenantCombobox tenants={allowedTenants} value={tenantId || null} onChange={(id) => { setTenantId(id || ''); setMaster(null); setLookupWarning(''); }} placeholder="Select A Company Or Use SAP Lookup" className="w-full" />
              {master?.company_name && <p className="text-xs text-muted-foreground">SAP Company: {master.company_name}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="existing-sap-code">SAP Vendor Code</Label>
                <div className="flex gap-2">
                  <Input id="existing-sap-code" value={sapVendorCode} onChange={(e) => { if (master?.tenant_id) setTenantId(''); setSapVendorCode(e.target.value); setMaster(null); setLookupWarning(''); }} placeholder="Enter Exact SAP Vendor Code" />
                  <Button type="button" variant="outline" onClick={() => lookup.mutate()} disabled={lookup.isPending || !sapVendorCode.trim()}>{lookup.isPending ? <InlineSpinner /> : <Search className="h-4 w-4 mr-2" />}Lookup</Button>
                </div>
              </div>
              <div className="space-y-2"><Label htmlFor="existing-vendor-name">Vendor Name</Label><Input id="existing-vendor-name" value={master?.vendor_name || ''} readOnly placeholder="Filled By SAP Lookup" /></div>
            </div>
            {lookupWarning && <Alert><AlertDescription>{lookupWarning}</AlertDescription></Alert>}
            {master && <Card className="border-primary/30 bg-primary/5"><CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4" />SAP Master Data</CardTitle></CardHeader><CardContent className="grid sm:grid-cols-2 gap-3 text-sm"><div><span className="text-muted-foreground">Vendor Name</span><p className="font-medium">{master.vendor_name || '—'}</p></div><div><span className="text-muted-foreground">Company Name</span><p className="font-medium">{master.company_name || '—'}</p></div><div><span className="text-muted-foreground">SAP Email</span><p className="font-medium break-all">{master.email || 'Not provided by SAP'}</p></div><div><span className="text-muted-foreground">BP Number</span><p className="font-medium">{master.bp_number || '—'}</p></div><div><span className="text-muted-foreground">GSTIN</span><p>{master.gstin || '—'}</p></div><div><span className="text-muted-foreground">PAN</span><p>{master.pan || '—'}</p></div><div><span className="text-muted-foreground">Company Code</span><p>{master.company_code || '—'}</p></div></CardContent></Card>}
            <div className="grid sm:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="existing-email">Vendor Email</Label><Input id="existing-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="existing-phone">Contact Number</Label><Input id="existing-phone" inputMode="numeric" maxLength={10} value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))} /></div></div>
            <div className="grid sm:grid-cols-2 gap-4">{!onBehalf && <div className="space-y-2"><Label>Link Validity</Label><Select value={expiryDays} onValueChange={setExpiryDays}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['7','14','30','60'].map((days) => <SelectItem key={days} value={days}>{days} Days</SelectItem>)}</SelectContent></Select></div>}<div className="space-y-2"><Label>Approval Route</Label><Select value={approvalMode} onValueChange={setApprovalMode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="direct_reconciliation">Direct To Reconciliation</SelectItem><SelectItem value="standard_approval">Standard Approval</SelectItem></SelectContent></Select></div></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => onDialogOpenChange(false)}>Cancel</Button><Button onClick={() => create.mutate()} disabled={!master || !tenantId || create.isPending}>{create.isPending ? <InlineSpinner className="mr-2" /> : <Mail className="h-4 w-4 mr-2" />}{onBehalf ? 'Start Revalidation' : 'Create Invitation'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
