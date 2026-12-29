import { test, expect } from 'bun:test';
import { editablePermissionChanges, existingVendorScreenVisible, isAvailableScreen, isExistingVendorApi, visibleSapApiConfigs } from './existingVendorAvailability';

test('missing setting defaults to visible and explicit saved Off remains hidden', () => {
  expect(existingVendorScreenVisible(undefined)).toBe(true);
  expect(existingVendorScreenVisible({ visible: true })).toBe(true);
  expect(existingVendorScreenVisible({ visible: false })).toBe(false);
});
test('Off hides every Existing Vendor screen key but not New Vendor or shared screens', () => {
  for (const key of ['vendor_invitations_existing','existing_vendor_reconciliation','existing_vendor_approvals','existing_vendors']) {
    expect(isAvailableScreen(key, false)).toBe(false);
    expect(isAvailableScreen(key, true)).toBe(true);
  }
  for (const key of ['vendor_invitations_new','vendor_invitations','buyer_approval','sap_sync','dashboard']) expect(isAvailableScreen(key, false)).toBe(true);
});
test('saving unrelated permissions when hidden preserves Existing Vendor permission values', () => {
  const saved = { vendor_invitations_existing: true, existing_vendor_reconciliation: false, dashboard: false };
  const draft = { vendor_invitations_existing: false, existing_vendor_reconciliation: true, dashboard: true };
  expect(editablePermissionChanges(draft, saved, false)).toEqual([{ screen_key: 'dashboard', can_access: true }]);
  expect(saved.vendor_invitations_existing).toBe(true);
  expect(editablePermissionChanges(draft, saved, true)).toHaveLength(3);
});
test('API visibility filters only explicitly Existing Vendor entries and does not change their data', () => {
  const configs = [{ name: 'Existing Vendor Details', is_active: true }, { name: 'SAP BP Creation' }, { name: 'Shared API', api_type: 'existing_vendor' }, { name: 'Update existing vendor bank records' }];
  expect(visibleSapApiConfigs(configs, false)).toEqual([configs[1], configs[3]]);
  expect(visibleSapApiConfigs(configs, true)).toEqual(configs);
  expect(configs[0].is_active).toBe(true);
  expect(isExistingVendorApi({ name: ' existing_vendor Details ' })).toBe(true);
});