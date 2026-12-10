import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export type ApprovalStage = 'BUYER' | 'SCM_MANAGER' | 'SCM_HEAD' | 'FINANCE_1' | 'FINANCE_2' | 'CEO_OFFICE';

export interface StageApprovalItem {
  progressId: string | null;
  vendorId: string;
  referenceNumber?: string | null;
  vendorName: string;
  submittedAt: string | null;
  isMsme: boolean;
  isInternational?: boolean;
  levelNumber: number;
  levelName: string;
  approvalMode: string;
  stage: ApprovalStage;
  blockedByPrevious: boolean;
  kind?: 'pending' | 'rejected';
  tenantId?: string | null;
  vendorCompany?: string | null;
  invitationCompany?: string | null;
  companyMismatch?: boolean;
  buyerName?: string | null;
  buyerEmail?: string | null;
  vendorEmail?: string | null;
  mappedScmManagers?: Array<{ name: string | null; email: string | null }>;
  rejectionComments?: string | null;
  rejectionFromStage?: string | null;
  rejectionAt?: string | null;
  isOnBehalf?: boolean;
  invitationId?: string | null;
}




/**
 * Returns vendors currently waiting at the given stage where the logged-in user
 * is configured as an approver. The `blockedByPrevious` flag is computed
 * server-side via a service-role edge function so RLS on
 * `vendor_approval_progress` cannot hide earlier rows in the chain.
 */
export function usePendingApprovalsByStage(stage: ApprovalStage) {
  const { user } = useAuth();
  const [items, setItems] = useState<StageApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) { setItems([]); setLoading(false); return; }
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase.functions.invoke(
        'list-pending-approvals-by-stage',
        { body: { stage } },
      );
      if (error) {
        const response = (error as { context?: Response }).context;
        const payload = response ? await response.clone().json().catch(() => null) : null;
        throw new Error(payload?.error || error.message);
      }
      if (data?.error) throw new Error(data.error);
      if (!Array.isArray(data?.items)) throw new Error('Invalid approval response.');
      setItems((data?.items ?? []) as StageApprovalItem[]);
    } catch (err) {
      console.error('list-pending-approvals-by-stage failed', err);
      setLoadError(err instanceof Error ? err.message : 'Could not load approvals.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, stage]);

  useEffect(() => { load(); }, [load]);

  return { items, loading, error: loadError, refresh: load };
}
