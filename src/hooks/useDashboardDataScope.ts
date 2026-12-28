import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { DashboardDataScope } from '@/lib/dashboardDataScope';

export function useDashboardDataScope() {
  const { user, rolesLoading } = useAuth();
  return useQuery({
    queryKey: ['dashboard-data-scope', user?.id],
    enabled: !!user?.id && !rolesLoading,
    queryFn: async (): Promise<DashboardDataScope> => {
      const { data, error } = await supabase.rpc('dashboard_reader_scope', { _user_id: user!.id });
      if (error) throw error;
      return data === 'all_companies_read_only' || data === 'assigned_companies' ? data : null;
    },
    staleTime: 0,
  });
}