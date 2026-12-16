import { assertEquals, assertRejects } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import { buyerAutoApproval, revalidationForBuyer, invitationForToken, seedExistingVendorApproval } from './existing-vendor.ts';

const invitation = { id: 'invite', created_on_behalf: true, onboarding_type: 'existing_vendor', created_by: 'buyer', tenant_id: 'company', expires_at: '2099-01-01' };
function fakeAdmin(invite = invitation, options: { permission?: boolean; membership?: boolean; privileged?: boolean; recordBuyer?: string } = {}) {
  let inserted: any[] = [];
  const admin = {
    rpc: async (name: string) => ({ data: name === 'can_access_screen' ? options.permission !== false : name === 'user_belongs_to_tenant' ? options.membership !== false : options.privileged === true, error: null }),
    from: (table: string) => {
      const result = table === 'vendor_invitations' ? invite : { id: 'record', invitation_id: 'invite', buyer_user_id: options.recordBuyer || 'buyer', tenant_id: 'company' };
      const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: result, error: null }), delete: () => q, then: (resolve: any) => resolve({ data: table === 'buyer_approval_flows' ? [{ tenant_id: 'company', scm_manager_user_id: 'scm', finance_2_user_id: 'finance', skip_ceo_office: true }] : null, error: null }), insert: async (rows: any[]) => { inserted = rows; return { error: null }; } };
      return q;
    },
  };
  return { admin, rows: () => inserted };
}
Deno.test('only actual submitting buyer in an on-behalf flow auto-approves Buyer', () => {
  assertEquals(buyerAutoApproval(invitation, 'buyer'), true);
  assertEquals(buyerAutoApproval(invitation, 'other'), false);
  assertEquals(buyerAutoApproval({ ...invitation, created_on_behalf: false }, 'buyer'), false);
  assertEquals(buyerAutoApproval(invitation), false);
});
Deno.test('on-behalf resolver admits creator with current company permission', async () => {
  const { admin } = fakeAdmin();
  assertEquals((await revalidationForBuyer(admin, 'invite', 'buyer')).revalidation.buyer_user_id, 'buyer');
});
Deno.test('other buyer cannot open on-behalf record', async () => {
  await assertRejects(() => revalidationForBuyer(fakeAdmin().admin, 'invite', 'other'), Error, 'different buyer');
});
Deno.test('removed company or process access denies creator', async () => {
  await assertRejects(() => revalidationForBuyer(fakeAdmin(invitation, { membership: false }).admin, 'invite', 'buyer'), Error, 'company');
  await assertRejects(() => revalidationForBuyer(fakeAdmin(invitation, { permission: false }).admin, 'invite', 'buyer'), Error, 'permission');
});
Deno.test('expired on-behalf drafts and ordinary invitations cannot use buyer mode', async () => {
  await assertRejects(() => revalidationForBuyer(fakeAdmin({ ...invitation, expires_at: '2000-01-01' }).admin, 'invite', 'buyer'), Error, 'expired');
  await assertRejects(() => revalidationForBuyer(fakeAdmin({ ...invitation, created_on_behalf: false }).admin, 'invite', 'buyer'), Error, 'different buyer');
});
Deno.test('on-behalf token cannot claim a vendor account', async () => {
  await assertRejects(() => invitationForToken(fakeAdmin().admin, 'token'), Error, 'creating buyer');
});
Deno.test('standard approval completes Buyer only and starts SCM, retaining Finance', async () => {
  const fake = fakeAdmin();
  const seeded = await seedExistingVendorApproval(fake.admin, { id: 'record', tenant_id: 'company' }, invitation, {}, 'buyer');
  assertEquals(seeded.firstStage, 'SCM_MANAGER');
  assertEquals(fake.rows().map(r => [r.stage, r.status]), [['BUYER','approved'], ['SCM_MANAGER','pending'], ['FINANCE_2','pending']]);
  assertEquals(fake.rows()[0].acted_by, 'buyer');
});
Deno.test('normal recipient submission still starts with pending Buyer', async () => {
  const fake = fakeAdmin();
  assertEquals((await seedExistingVendorApproval(fake.admin, { id: 'record', tenant_id: 'company' }, { ...invitation, created_on_behalf: false }, {}, 'buyer')).firstStage, 'BUYER');
  assertEquals(fake.rows()[0].status, 'pending');
});
Deno.test('all later stages skipped leads to reconciliation, not empty approval queue', async () => {
  const fake = fakeAdmin();
  const original = fake.admin.from;
  fake.admin.from = (table: string) => table === 'buyer_approval_flows' ? { select: () => ({ eq: async () => ({ data: [{ tenant_id: 'company' }], error: null }) }) } as any : original(table);
  assertEquals((await seedExistingVendorApproval(fake.admin, { id: 'record', tenant_id: 'company' }, invitation, {}, 'buyer')).firstStage, null);
});
