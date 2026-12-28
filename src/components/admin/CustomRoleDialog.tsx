import { useEffect, useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface CustomRoleData {
  id?: string;
  name: string;
  description: string | null;
  is_active: boolean;
  data_scope?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: CustomRoleData | null;
  onSave: (data: CustomRoleData) => Promise<void>;
}

export function CustomRoleDialog({ open, onOpenChange, initial, onSave }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [dataScope, setDataScope] = useState('assigned_companies');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '');
      setDescription(initial?.description ?? '');
      setIsActive(initial?.is_active ?? true);
      setDataScope(initial?.data_scope ?? 'assigned_companies');
    }
  }, [open, initial]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({ id: initial?.id, name: name.trim(), description: description.trim() || null, is_active: isActive, data_scope: dataScope });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial?.id ? 'Edit Custom Role' : 'Create Custom Role'}</DialogTitle>
          <DialogDescription>
            Choose screen access separately. Data Scope controls read-only Dashboard visibility, regardless of role name.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="custom-role-name">Role Name *</Label>
            <Input id="custom-role-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Regional Approver" />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this role can do" rows={3} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="custom-role-data-scope">Data Scope</Label>
            <Select value={dataScope} onValueChange={setDataScope}>
              <SelectTrigger id="custom-role-data-scope"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="assigned_companies">Assigned Companies Only</SelectItem>
                <SelectItem value="all_companies_read_only">All Companies (Read Only)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Requires Dashboard screen access. Includes vendor details, document viewing and approval comments. Does not grant edit or approval actions. Existing Buyer, Finance, SCM, SAP and admin access is unchanged.</p>
          </div>
          <div className="flex items-center justify-between border rounded-md p-3">
            <div>
              <Label>Active</Label>
              <p className="text-xs text-muted-foreground">Inactive roles do not grant any permissions.</p>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
