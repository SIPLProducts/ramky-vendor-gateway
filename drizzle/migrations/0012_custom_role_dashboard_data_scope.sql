ALTER TABLE public.custom_roles ADD COLUMN IF NOT EXISTS data_scope text NOT NULL DEFAULT 'assigned_companies';
ALTER TABLE public.custom_roles ADD CONSTRAINT custom_roles_data_scope_check CHECK (data_scope IN ('assigned_companies','all_companies_read_only'));
COMMENT ON COLUMN public.custom_roles.data_scope IS 'Dashboard read-only visibility for non-operational custom roles; existing roles default to assigned companies.';

CREATE OR REPLACE FUNCTION public.dashboard_reader_scope(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT CASE WHEN _user_id = (select auth.uid()) AND NOT EXISTS (
   SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','sharvi_admin','customer_admin','purchase','finance')
 ) AND NOT EXISTS (
   SELECT 1 FROM public.user_custom_roles u JOIN public.custom_roles r ON r.id=u.custom_role_id
   WHERE u.user_id=_user_id AND r.is_active AND lower(trim(r.name)) IN
   ('admin','sharvi admin','customer admin','buyer','scm co','scm head','finance 1','finance 2','finance approval','ceo office','sap team')
 ) THEN (
   SELECT CASE WHEN bool_or(r.data_scope='all_companies_read_only') THEN 'all_companies_read_only' ELSE 'assigned_companies' END
   FROM public.user_custom_roles u JOIN public.custom_roles r ON r.id=u.custom_role_id
   JOIN public.custom_role_screen_permissions p ON p.custom_role_id=r.id AND p.screen_key='dashboard' AND p.can_access
   WHERE u.user_id=_user_id AND r.is_active HAVING count(*)>0
 ) END;
$$;
CREATE OR REPLACE FUNCTION public.dashboard_can_read_vendor(_user_id uuid, _vendor_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.vendors v WHERE v.id=_vendor_id AND (
 public.dashboard_reader_scope(_user_id)='all_companies_read_only' OR
 (public.dashboard_reader_scope(_user_id)='assigned_companies' AND v.tenant_id IN (SELECT tenant_id FROM public.user_tenants WHERE user_id=_user_id))));
$$;
REVOKE EXECUTE ON FUNCTION public.dashboard_reader_scope(uuid), public.dashboard_can_read_vendor(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_reader_scope(uuid), public.dashboard_can_read_vendor(uuid,uuid) TO authenticated,service_role;

DO $$
DECLARE t text; expression text; existing record;
BEGIN
 FOR t, expression IN SELECT * FROM (VALUES
 ('vendors','public.dashboard_can_read_vendor((select auth.uid()), id)'),
 ('vendor_documents','public.dashboard_can_read_vendor((select auth.uid()), vendor_id)'),
 ('vendor_validations','public.dashboard_can_read_vendor((select auth.uid()), vendor_id)'),
 ('vendor_approval_progress','public.dashboard_can_read_vendor((select auth.uid()), vendor_id)'),
 ('vendor_approval_history','public.dashboard_can_read_vendor((select auth.uid()), vendor_id)'),
 ('vendor_invitations','public.dashboard_can_read_vendor((select auth.uid()), vendor_id)')) AS rules(t,e)
 LOOP
 SELECT policyname,qual INTO existing FROM pg_policies WHERE schemaname='public' AND tablename=t AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles=ARRAY['authenticated']::name[] ORDER BY policyname LIMIT 1;
 IF FOUND THEN
 EXECUTE format('ALTER POLICY %I ON public.%I USING ((%s) OR (%s))',existing.policyname,t,existing.qual,expression);
 ELSE
 EXECUTE format('CREATE POLICY "Dashboard readers view scoped records" ON public.%I FOR SELECT TO authenticated USING (%s)',t,expression);
 END IF;
 EXECUTE format('CREATE POLICY "Dashboard readers cannot insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((select public.dashboard_reader_scope((select auth.uid()))) IS NULL)',t);
 EXECUTE format('CREATE POLICY "Dashboard readers cannot update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((select public.dashboard_reader_scope((select auth.uid()))) IS NULL) WITH CHECK ((select public.dashboard_reader_scope((select auth.uid()))) IS NULL)',t);
 EXECUTE format('CREATE POLICY "Dashboard readers cannot delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((select public.dashboard_reader_scope((select auth.uid()))) IS NULL)',t);
 END LOOP;
END $$;

CREATE POLICY "Dashboard readers scoped file visibility" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (bucket_id <> 'vendor-documents' OR (select public.dashboard_reader_scope((select auth.uid()))) IS NULL OR EXISTS (
 SELECT 1 FROM public.vendor_documents d WHERE d.file_path=storage.objects.name AND public.dashboard_can_read_vendor((select auth.uid()),d.vendor_id)));
CREATE POLICY "Dashboard readers cannot upload vendor files" ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id <> 'vendor-documents' OR (select public.dashboard_reader_scope((select auth.uid()))) IS NULL);
CREATE POLICY "Dashboard readers cannot replace vendor files" ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
USING (bucket_id <> 'vendor-documents' OR (select public.dashboard_reader_scope((select auth.uid()))) IS NULL)
WITH CHECK (bucket_id <> 'vendor-documents' OR (select public.dashboard_reader_scope((select auth.uid()))) IS NULL);
CREATE POLICY "Dashboard readers cannot delete vendor files" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
USING (bucket_id <> 'vendor-documents' OR (select public.dashboard_reader_scope((select auth.uid()))) IS NULL);
NOTIFY pgrst, 'reload schema';