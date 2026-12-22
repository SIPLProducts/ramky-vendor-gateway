import { test, expect } from 'bun:test';
import { invitationProcess } from './invitationProcess';

test('legacy verified invitation opens New Vendor registration', () => {
  expect(invitationProcess({ status: 'verified', vendor_id: null })).toBe('new');
});
test('current process check opens New Vendor registration', () => {
  expect(invitationProcess({ status: 'process_checked', onboarding_type: 'new_vendor' })).toBe('new');
});
test('explicit Existing Vendor identity remains paused even with verified status', () => {
  expect(invitationProcess({ status: 'verified', onboarding_type: 'existing_vendor' })).toBe('existing');
});
test('unknown or unverified responses cannot open registration', () => {
  for (const data of [null, undefined, {}, { status: 'pending' }, { status: 'expired' }, { status: 'process_checked' }, { status: 'verified', onboarding_type: 'unknown' }]) {
    expect(() => invitationProcess(data)).toThrow('Unable to verify the invitation process.');
  }
});