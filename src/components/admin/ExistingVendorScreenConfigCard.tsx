import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useExistingVendorVisibility, useSaveExistingVendorVisibility } from '@/hooks/useExistingVendorVisibility';
import { Eye, Save } from 'lucide-react';

export function ExistingVendorScreenConfigCard() {
  const query = useExistingVendorVisibility();
  const save = useSaveExistingVendorVisibility();
  const [visible, setVisible] = useState(true);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (query.data !== undefined) { setVisible(query.data); setDirty(false); } }, [query.data]);
  return <Card>
    <CardHeader><div className="flex flex-wrap items-center justify-between gap-4"><div>
      <CardTitle className="flex items-center gap-2"><Eye className="h-5 w-5 text-primary" />Existing Vendor Configuration</CardTitle>
      <CardDescription>Show or hide Existing Vendor screens across the portal and their API configuration entries.</CardDescription>
    </div><Button disabled={!dirty || query.isPending || !!query.error || save.isPending} onClick={() => save.mutate(visible, { onSuccess: () => setDirty(false) })}><Save className="mr-2 h-4 w-4" />{save.isPending ? 'Saving…' : 'Save Changes'}</Button></div></CardHeader>
    <CardContent className="space-y-4">
      {query.error ? <div role="alert"><p>Unable to load Existing Vendor screen configuration.</p><Button variant="outline" onClick={() => query.refetch()}>Retry</Button></div> : query.isPending ? <p role="status">Loading screen configuration…</p> : <div className="flex items-center justify-between gap-4 rounded-lg border p-4"><div><Label htmlFor="existing-vendor-screens">Show Existing Vendor Screens</Label><p className="mt-1 text-sm text-muted-foreground">Includes invitations, registration, approvals, reconciliation, audit tabs, process controls and Existing Vendor API entries.</p></div><Switch id="existing-vendor-screens" checked={visible} onCheckedChange={(value) => { setVisible(value); setDirty(true); }} /></div>}
      <p className="text-sm text-muted-foreground">Visibility only. Functions and APIs keep working. Records, documents, saved permissions and New Vendor behavior are unchanged. Existing permissions still decide who can access visible screens.</p>
      {dirty && <p className="text-sm text-muted-foreground">You have unsaved changes.</p>}
    </CardContent>
  </Card>;
}