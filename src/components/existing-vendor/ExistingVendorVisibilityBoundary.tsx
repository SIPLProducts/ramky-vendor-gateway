import type { ReactNode } from 'react';
import { useExistingVendorVisibility } from '@/hooks/useExistingVendorVisibility';
import { Button } from '@/components/ui/button';

export function ExistingVendorVisibilityBoundary({ children }: { children: ReactNode }) {
  const { visible, isPending, error, refetch } = useExistingVendorVisibility();
  if (isPending) return <div role="status" className="p-6">Loading screen configuration…</div>;
  if (error) return <div role="alert" className="space-y-3 p-6"><p>Unable to load Existing Vendor screen configuration.</p><Button variant="outline" onClick={() => refetch()}>Retry</Button></div>;
  if (!visible) return <div role="status" className="mx-auto max-w-xl space-y-3 rounded-lg border bg-card p-6"><h1 className="text-xl font-semibold">Existing Vendor Screens Hidden</h1><p className="text-muted-foreground">Existing Vendor screens are hidden by administrator configuration. Records, permissions and APIs remain unchanged.</p></div>;
  return <>{children}</>;
}

export function ExistingVendorVisibilityErrorNotice() {
  const { error, refetch } = useExistingVendorVisibility();
  if (!error) return null;
  return <div role="alert" className="m-4 rounded-lg border bg-card p-4"><p>Unable to load Existing Vendor screen configuration. Existing Vendor screens remain hidden; other screens are available.</p><Button className="mt-2" variant="outline" onClick={() => refetch()}>Retry Screen Configuration</Button></div>;
}