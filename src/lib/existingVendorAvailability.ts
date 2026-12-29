// Keep frontend and server availability aligned with the storage restoration migration.
export const EXISTING_VENDOR_ENABLED = true;
export const EXISTING_VENDOR_PAUSE_MESSAGE = 'Existing Vendor functionality is temporarily unavailable.';
export const EXISTING_VENDOR_SCREEN_KEYS = new Set(['vendor_invitations_existing', 'existing_vendor_reconciliation', 'existing_vendor_approvals', 'existing_vendors']);
export function isAvailableScreen(key: string, visible = true): boolean {
  return visible || !EXISTING_VENDOR_SCREEN_KEYS.has(key);
}
export function editablePermissionChanges(draft: Record<string, boolean>, saved: Record<string, boolean>, visible = true) {
  return Object.keys(draft).filter((key) => isAvailableScreen(key, visible) && !!draft[key] !== !!saved[key])
    .map((key) => ({ screen_key: key, can_access: !!draft[key] }));
}
export function existingVendorScreenVisible(value: unknown): boolean {
  return !value || typeof value !== 'object' || (value as { visible?: unknown }).visible !== false;
}
export function isExistingVendorApi(config: { name?: string; api_type?: string }): boolean {
  return config.api_type === 'existing_vendor' || /^existing[\s_-]+vendor(?:[\s_-]|$)/i.test(config.name?.trim() || '');
}
export function visibleSapApiConfigs<T extends { name?: string; api_type?: string }>(configs: T[], visible: boolean): T[] {
  return visible ? configs : configs.filter((config) => !isExistingVendorApi(config));
}
