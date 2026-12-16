import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { functionErrorMessage } from '@/lib/functionErrors';
import { formatDateTime } from '@/lib/dateFormat';
import { formatStageLevelHistory } from '@/lib/approvalLabels';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

export type ExistingComment = {
  id: string;
  stage: string | null;
  level_number: number | null;
  action: string;
  comments: string;
  acted_at: string | null;
  acted_by_name: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  revalidationId: string | null;
  vendorName?: string;
  referenceNumber?: string | null;
};

const humanize = (value: string) => value.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const stageLabel = (row: ExistingComment) => ['SUBMISSION', 'RECONCILIATION'].includes(row.stage || '')
  ? humanize(row.stage!)
  : formatStageLevelHistory(row.stage || '', row.level_number ?? 0);
const actionVariant = (action: string): 'secondary' | 'destructive' | 'outline' => {
  if (['approved', 'submitted', 'reconciled'].includes(action)) return 'secondary';
  if (['rejected', 'approval_rejected'].includes(action)) return 'destructive';
  return 'outline';
};

export function ExistingVendorCommentsDialog({ open, onOpenChange, revalidationId, vendorName, referenceNumber }: Props) {
  const query = useQuery({
    queryKey: ['existing-vendor-comments', revalidationId],
    enabled: open && !!revalidationId,
    queryFn: async (): Promise<ExistingComment[]> => {
      const { data, error } = await supabase.functions.invoke('manage-existing-vendor-reconciliation', {
        body: { action: 'comments', id: revalidationId },
      });
      if (error) throw new Error(await functionErrorMessage(error, data, 'Could not load Existing Vendor comments.'));
      if (data?.error) throw new Error(data.error);
      if (!Array.isArray(data?.items)) throw new Error('Invalid comments response.');
      return data.items;
    },
  });
  const rows = query.data ?? [];
  const latest = rows[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Approval Comments</DialogTitle>
          <DialogDescription>{vendorName || 'Existing Vendor'}{referenceNumber ? ` — Ref: ${referenceNumber}` : ''}</DialogDescription>
        </DialogHeader>
        {query.isPending ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mr-2" />Loading…</div>
        ) : query.isError ? (
          <Alert variant="destructive"><AlertDescription>{(query.error as Error).message}</AlertDescription></Alert>
        ) : !latest ? (
          <div className="py-10 text-center text-sm text-muted-foreground">No comments recorded yet.</div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md border bg-muted/40 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Badge>Latest Comment</Badge>
                <span className="text-xs text-muted-foreground">
                  {stageLabel(latest)}{latest.acted_by_name ? ` · ${latest.acted_by_name}` : ''}{latest.acted_at ? ` · ${formatDateTime(latest.acted_at, '')}` : ''}
                </span>
              </div>
              <div className="whitespace-pre-wrap text-sm">{latest.comments}</div>
            </div>
            <div className="max-h-[50vh] overflow-auto border rounded-md">
              <Table>
                <TableHeader><TableRow><TableHead>Approval Stage</TableHead><TableHead>Approver Name</TableHead><TableHead>Action</TableHead><TableHead>Comments</TableHead><TableHead className="whitespace-nowrap">Date &amp; Time</TableHead></TableRow></TableHeader>
                <TableBody>{rows.map(row => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{stageLabel(row)}</TableCell>
                    <TableCell>{row.acted_by_name || '—'}</TableCell>
                    <TableCell><Badge variant={actionVariant(row.action)}>{humanize(row.action)}</Badge></TableCell>
                    <TableCell className="whitespace-pre-wrap text-sm">{row.comments}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(row.acted_at, '—')}</TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
