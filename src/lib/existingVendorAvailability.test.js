import { test, expect } from 'bun:test';
import { EXISTING_VENDOR_ENABLED, isAvailableScreen, editablePermissionChanges } from './existingVendorAvailability';
import { EXISTING_VENDOR_ENABLED as SERVER_ENABLED, existingVendorPauseResponse } from '../../supabase/functions/_shared/existing-vendor-availability';
test('both application and server pause Existing Vendor', () => {
  expect(EXISTING_VENDOR_ENABLED).toBe(false);
  expect(SERVER_ENABLED).toBe(false);
  for (const key of ['vendor_invitations_existing','existing_vendor_reconciliation','existing_vendor_approvals']) expect(isAvailableScreen(key)).toBe(false);
});
test('New Vendor screens and shared approvals remain available', () => {
  for (const key of ['vendor_invitations_new','vendor_invitations','buyer_approval','finance2_approval','sap_sync','vendors']) expect(isAvailableScreen(key)).toBe(true);
});
test('unrelated permission saves do not write hidden Existing Vendor permissions', () => {
  const saved = { vendor_invitations_existing: true, existing_vendor_reconciliation: false, dashboard: false };
  const draft = { vendor_invitations_existing: false, existing_vendor_reconciliation: true, dashboard: true };
  expect(editablePermissionChanges(draft, saved)).toEqual([{screen_key:'dashboard',can_access:true}]);
  expect(saved.vendor_invitations_existing).toBe(true);
});
test('pause response returns safe explicit error and CORS', async () => {
  const response = existingVendorPauseResponse({'Access-Control-Allow-Origin':'*'});
  expect(response.status).toBe(503);
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect((await response.json()).code).toBe('existing_vendor_paused');
});
