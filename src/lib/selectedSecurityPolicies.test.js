import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../drizzle/migrations/0011_scope_selected_role_and_audit_policies.sql', import.meta.url), 'utf8');
const policy = (name) => sql.split(';').find((statement) => statement.includes(`ALTER POLICY "${name}"`));

describe('selected access-policy regression guards', () => {
  test('audit inserts require caller identity and visible vendor', () => {
    const statement = policy('Insert audit logs for authenticated users');
    expect(statement).toContain('user_id = (select auth.uid()) AND');
    expect(statement).toContain('public.user_can_see_vendor((select auth.uid()), vendor_id)');
    expect(statement).toContain('TO authenticated');
  });
  for (const name of ['Authenticated can view all user roles', 'Authenticated can view all user custom roles', 'Authenticated can view all user tenants']) {
    test(`${name} is scoped to self or authorized administration`, () => {
      const statement = policy(name);
      expect(statement).toContain('user_id = (select auth.uid())');
      expect(statement).toContain('public.is_admin_like');
      expect(statement).toContain("'user_management'");
      expect(statement).not.toMatch(/USING\s*\(true\)/i);
    });
  }
  test('built-in permission reads use caller role assignments', () => {
    expect(policy('Everyone can read role permissions')).toContain('role IN (SELECT ur.role FROM public.user_roles ur WHERE ur.user_id = (select auth.uid()))');
  });
  test('custom permission reads use caller custom-role assignments', () => {
    expect(policy('All authenticated can read custom role permissions')).toContain('custom_role_id IN (SELECT ucr.custom_role_id FROM public.user_custom_roles ucr WHERE ucr.user_id = (select auth.uid()))');
  });
});