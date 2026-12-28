// Keep frontend and server availability aligned with the storage restoration migration.
export const EXISTING_VENDOR_ENABLED = true;
export const EXISTING_VENDOR_PAUSE_MESSAGE = 'Existing Vendor functionality is temporarily unavailable.';
export function existingVendorPauseResponse(headers: HeadersInit): Response | null {
  if (EXISTING_VENDOR_ENABLED) return null;
  return new Response(JSON.stringify({ error: EXISTING_VENDOR_PAUSE_MESSAGE, message: EXISTING_VENDOR_PAUSE_MESSAGE, code: 'existing_vendor_paused' }), {
    status: 503, headers: { ...Object.fromEntries(new Headers(headers)), 'Content-Type': 'application/json' },
  });
}
