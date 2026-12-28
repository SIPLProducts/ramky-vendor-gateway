import { test, expect } from 'bun:test';
import { EXISTING_VENDOR_ENABLED, isAvailableScreen, editablePermissionChanges } from './existingVendorAvailability';
import { EXISTING_VENDOR_ENABLED as SERVER_ENABLED, existingVendorPauseResponse } from '../../supabase/functions/_shared/existing-vendor-availability';
test('both application and server enable Existing Vendor', () => {
  expect(EXISTING_VENDOR_ENABLED).toBe(true);
  expect(SERVER_ENABLED).toBe(true);
  for (const key of ['vendor_invitations_existing','existing_vendor_reconciliation','existing_vendor_approvals']) expect(isAvailableScreen(key)).toBe(true);
});
test('New Vendor screens and shared approvals remain available', () => {
  for (const key of ['vendor_invitations_new','vendor_invitations','buyer_approval','finance2_approval','sap_sync','vendors']) expect(isAvailableScreen(key)).toBe(true);
});
test('Existing Vendor permissions can be edited again without mutating saved values', () => {
  const saved = { vendor_invitations_existing: true, existing_vendor_reconciliation: false, dashboard: false };
  const draft = { vendor_invitations_existing: false, existing_vendor_reconciliation: true, dashboard: true };
  expect(editablePermissionChanges(draft, saved)).toEqual([{screen_key:'vendor_invitations_existing',can_access:false},{screen_key:'existing_vendor_reconciliation',can_access:true},{screen_key:'dashboard',can_access:true}]);
  expect(saved.vendor_invitations_existing).toBe(true);
});
test('enabled server does not short-circuit normal authorization', () => {
  const response = existingVendorPauseResponse({'Access-Control-Allow-Origin':'*'});
  expect(response).toBeNull();
});
