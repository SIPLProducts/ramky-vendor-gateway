// Keep frontend and server availability aligned with the storage restoration migration.
export const EXISTING_VENDOR_ENABLED = true;
export const EXISTING_VENDOR_PAUSE_MESSAGE = 'Existing Vendor functionality is temporarily unavailable.';
export const EXISTING_VENDOR_SCREEN_KEYS = new Set(['vendor_invitations_existing', 'existing_vendor_reconciliation', 'existing_vendor_approvals']);
export function isAvailableScreen(key: string): boolean {
  return EXISTING_VENDOR_ENABLED || !EXISTING_VENDOR_SCREEN_KEYS.has(key);
}
export function editablePermissionChanges(draft: Record<string, boolean>, saved: Record<string, boolean>) {
  return Object.keys(draft).filter((key) => isAvailableScreen(key) && !!draft[key] !== !!saved[key])
    .map((key) => ({ screen_key: key, can_access: !!draft[key] }));
}
