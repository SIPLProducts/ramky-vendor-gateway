import { EXISTING_VENDOR_PAUSE_MESSAGE } from '@/lib/existingVendorAvailability';
export function ExistingVendorPaused() {
  return <div className="mx-auto max-w-xl p-6"><div role="status" className="rounded-lg border bg-card p-6 text-card-foreground"><h1 className="text-xl font-semibold">Existing Vendor Temporarily Paused</h1><p className="mt-3 text-muted-foreground">{EXISTING_VENDOR_PAUSE_MESSAGE}</p></div></div>;
}
