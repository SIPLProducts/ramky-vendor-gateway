import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { editablePermissionChanges, existingVendorScreenVisible, isAvailableScreen } from '@/lib/existingVendorAvailability';

export const EXISTING_VENDOR_VISIBILITY_KEY = 'screen_config_existing_vendor';
const queryKey = ['screen-config', 'existing-vendor'];

export function useExistingVendorVisibility() {
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.from('portal_config').select('config_value')
        .eq('config_key', EXISTING_VENDOR_VISIBILITY_KEY).maybeSingle();
      if (error) throw error;
      return existingVendorScreenVisible(data?.config_value);
    },
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
  });
  const visible = query.isSuccess && !query.isError && query.data;
  return {
    ...query, visible,
    isAvailableScreen: (key: string) => isAvailableScreen(key, visible),
    editablePermissionChanges: (draft: Record<string, boolean>, saved: Record<string, boolean>) => editablePermissionChanges(draft, saved, visible),
  };
}

export function useSaveExistingVendorVisibility() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (visible: boolean) => {
      const { error } = await supabase.from('portal_config').upsert({
        config_key: EXISTING_VENDOR_VISIBILITY_KEY, config_value: { visible },
        description: 'Presentation-only visibility of Existing Vendor screens and API configuration entries',
      }, { onConflict: 'config_key' });
      if (error) throw error;
    },
    onSuccess: async (_, visible) => {
      qc.setQueryData(queryKey, visible);
      await qc.invalidateQueries({ queryKey });
      toast({ title: 'Screen Configuration Saved', description: 'Existing Vendor screen visibility updated. Functions remain enabled.' });
    },
    onError: (error: Error) => toast({ title: 'Error Saving Configuration', description: error.message, variant: 'destructive' }),
  });
}