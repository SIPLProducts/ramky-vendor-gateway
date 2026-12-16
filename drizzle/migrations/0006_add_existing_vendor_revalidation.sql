ALTER TABLE public.vendor_invitations
  ADD COLUMN onboarding_type text NOT NULL DEFAULT 'new_vendor',
  ADD COLUMN sap_vendor_code text,
  ADD COLUMN revalidation_approval_mode text;

ALTER TABLE public.vendor_invitations
  ADD CONSTRAINT vendor_invitations_onboarding_type_check
    CHECK (onboarding_type IN ('new_vendor', 'existing_vendor')),
  ADD CONSTRAINT vendor_invitations_revalidation_process_check
    CHECK (
      (onboarding_type = 'new_vendor' AND sap_vendor_code IS NULL AND revalidation_approval_mode IS NULL)
      OR
      (onboarding_type = 'existing_vendor' AND nullif(btrim(sap_vendor_code), '') IS NOT NULL
        AND revalidation_approval_mode IN ('direct_reconciliation', 'standard_approval'))
    );

CREATE INDEX vendor_invitations_onboarding_type_created_idx
  ON public.vendor_invitations (onboarding_type, created_at DESC);
CREATE INDEX vendor_invitations_sap_vendor_code_idx
  ON public.vendor_invitations (sap_vendor_code) WHERE sap_vendor_code IS NOT NULL;

CREATE TABLE public.existing_vendor_revalidations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL UNIQUE REFERENCES public.vendor_invitations(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  vendor_user_id uuid,
  buyer_user_id uuid,
  sap_vendor_code text NOT NULL,
  bp_number text,
  vendor_name text,
  company_code text,
  approval_mode text NOT NULL CHECK (approval_mode IN ('direct_reconciliation', 'standard_approval')),
  status text NOT NULL DEFAULT 'invited' CHECK (status IN (
    'invited','draft','submitted','in_approval','clarification_pending',
    'reconciliation_pending','under_review','reconciled','synced_to_sap',
    'completed','rejected','cancelled'
  )),
  current_stage text,
  sap_master_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  current_sap_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  vendor_submitted_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  kyc_api_results jsonb NOT NULL DEFAULT '{}'::jsonb,
  reconciliation_decisions jsonb NOT NULL DEFAULT '{}'::jsonb,
  submit_comments text,
  clarification_fields text[] NOT NULL DEFAULT '{}',
  clarification_comments text,
  created_by uuid,
  updated_by uuid,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  reconciled_at timestamptz,
  synced_to_sap_at timestamptz,
  dms_synced_at timestamptz,
  completed_at timestamptz
);
GRANT SELECT ON public.existing_vendor_revalidations TO authenticated;
GRANT ALL ON public.existing_vendor_revalidations TO service_role;
ALTER TABLE public.existing_vendor_revalidations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.existing_vendor_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  revalidation_id uuid NOT NULL REFERENCES public.existing_vendor_revalidations(id) ON DELETE RESTRICT,
  document_type text NOT NULL CHECK (document_type IN ('pan','gst','msme','bank')),
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size integer,
  mime_type text,
  is_current boolean NOT NULL DEFAULT true,
  uploaded_by uuid,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.existing_vendor_documents TO authenticated;
GRANT ALL ON public.existing_vendor_documents TO service_role;
ALTER TABLE public.existing_vendor_documents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.existing_vendor_approval_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  revalidation_id uuid NOT NULL REFERENCES public.existing_vendor_revalidations(id) ON DELETE RESTRICT,
  level_number integer NOT NULL,
  stage text NOT NULL CHECK (stage IN ('BUYER','SCM_MANAGER','SCM_HEAD','FINANCE_1','FINANCE_2','CEO_OFFICE')),
  assigned_to uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','skipped')),
  comments text,
  acted_by uuid,
  started_at timestamptz,
  acted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (revalidation_id, stage)
);
GRANT SELECT ON public.existing_vendor_approval_progress TO authenticated;
GRANT ALL ON public.existing_vendor_approval_progress TO service_role;
ALTER TABLE public.existing_vendor_approval_progress ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.existing_vendor_revalidation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  revalidation_id uuid NOT NULL REFERENCES public.existing_vendor_revalidations(id) ON DELETE RESTRICT,
  action text NOT NULL,
  from_status text,
  to_status text,
  stage text,
  comments text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  acted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.existing_vendor_revalidation_events TO authenticated;
GRANT ALL ON public.existing_vendor_revalidation_events TO service_role;
ALTER TABLE public.existing_vendor_revalidation_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sap_vendor_master_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  sap_vendor_code text NOT NULL,
  bp_number text,
  vendor_name text,
  company_code text,
  gstin text,
  pan text,
  email text,
  master_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL DEFAULT 'sap',
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, sap_vendor_code)
);
GRANT ALL ON public.sap_vendor_master_cache TO service_role;
ALTER TABLE public.sap_vendor_master_cache ENABLE ROW LEVEL SECURITY;

CREATE INDEX existing_vendor_revalidations_vendor_idx ON public.existing_vendor_revalidations (vendor_user_id, updated_at DESC);
CREATE INDEX existing_vendor_revalidations_buyer_idx ON public.existing_vendor_revalidations (buyer_user_id, updated_at DESC);
CREATE INDEX existing_vendor_revalidations_tenant_status_idx ON public.existing_vendor_revalidations (tenant_id, status, updated_at DESC);
CREATE INDEX existing_vendor_revalidations_sap_code_idx ON public.existing_vendor_revalidations (tenant_id, sap_vendor_code);
CREATE INDEX existing_vendor_documents_revalidation_idx ON public.existing_vendor_documents (revalidation_id, document_type, is_current);
CREATE INDEX existing_vendor_documents_uploaded_by_idx ON public.existing_vendor_documents (uploaded_by);
CREATE INDEX existing_vendor_approval_assigned_idx ON public.existing_vendor_approval_progress (assigned_to, status, stage);
CREATE INDEX existing_vendor_approval_acted_by_idx ON public.existing_vendor_approval_progress (acted_by);
CREATE INDEX existing_vendor_events_revalidation_idx ON public.existing_vendor_revalidation_events (revalidation_id, created_at DESC);
CREATE INDEX existing_vendor_events_acted_by_idx ON public.existing_vendor_revalidation_events (acted_by);
CREATE INDEX sap_vendor_master_cache_bp_idx ON public.sap_vendor_master_cache (bp_number) WHERE bp_number IS NOT NULL;

CREATE TRIGGER update_existing_vendor_revalidations_updated_at
BEFORE UPDATE ON public.existing_vendor_revalidations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_sap_vendor_master_cache_updated_at
BEFORE UPDATE ON public.sap_vendor_master_cache
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.can_access_screen(_user_id uuid, _screen_key text, _tenant_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key text;
  v_value boolean;
  v_has_custom boolean;
BEGIN
  IF _user_id IS NULL THEN RETURN false; END IF;
  SELECT EXISTS (SELECT 1 FROM public.user_custom_roles WHERE user_id = _user_id) INTO v_has_custom;

  FOREACH v_key IN ARRAY ARRAY[
    _screen_key,
    CASE _screen_key
      WHEN 'vendor_invitations_new' THEN 'vendor_invitations'
      WHEN 'vendor_invitations_existing' THEN 'vendor_invitations'
      WHEN 'existing_vendor_reconciliation' THEN 'sap_sync'
      ELSE NULL
    END
  ] LOOP
    IF v_key IS NULL THEN CONTINUE; END IF;

    SELECT p.can_access INTO v_value
    FROM public.user_custom_roles ucr
    JOIN public.custom_roles cr ON cr.id = ucr.custom_role_id AND cr.is_active = true
    JOIN public.custom_role_screen_permissions p ON p.custom_role_id = cr.id
    WHERE ucr.user_id = _user_id AND p.screen_key = v_key
      AND (_tenant_id IS NULL OR cr.tenant_id IS NULL OR cr.tenant_id = _tenant_id)
    ORDER BY p.can_access DESC
    LIMIT 1;
    IF FOUND THEN RETURN COALESCE(v_value, false); END IF;

    SELECT rp.can_access INTO v_value
    FROM public.user_roles ur
    JOIN public.role_screen_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id AND rp.screen_key = v_key
      AND (ur.role <> 'approver' OR NOT v_has_custom)
      AND ((_tenant_id IS NULL AND rp.tenant_id IS NULL) OR rp.tenant_id = _tenant_id)
    ORDER BY rp.can_access DESC
    LIMIT 1;
    IF FOUND THEN RETURN COALESCE(v_value, false); END IF;

    IF _tenant_id IS NOT NULL THEN
      SELECT rp.can_access INTO v_value
      FROM public.user_roles ur
      JOIN public.role_screen_permissions rp ON rp.role = ur.role
      WHERE ur.user_id = _user_id AND rp.screen_key = v_key AND rp.tenant_id IS NULL
        AND (ur.role <> 'approver' OR NOT v_has_custom)
      ORDER BY rp.can_access DESC
      LIMIT 1;
      IF FOUND THEN RETURN COALESCE(v_value, false); END IF;
    END IF;
  END LOOP;
  RETURN false;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.can_access_screen(uuid, text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_screen(uuid, text, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_view_existing_vendor_revalidation(_user_id uuid, _revalidation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.existing_vendor_revalidations r
    WHERE r.id = _revalidation_id AND (
      r.vendor_user_id = _user_id OR r.created_by = _user_id OR r.buyer_user_id = _user_id
      OR public.is_admin_like(_user_id) OR public.is_sap_team(_user_id)
      OR public.can_access_screen(_user_id, 'existing_vendor_reconciliation', r.tenant_id)
      OR EXISTS (
        SELECT 1 FROM public.existing_vendor_approval_progress p
        WHERE p.revalidation_id = r.id AND p.assigned_to = _user_id
      )
    )
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_view_existing_vendor_revalidation(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_view_existing_vendor_revalidation(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_edit_existing_vendor_documents(_user_id uuid, _revalidation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.existing_vendor_revalidations r
    WHERE r.id = _revalidation_id AND r.vendor_user_id = _user_id
      AND r.status IN ('invited','draft','clarification_pending')
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_edit_existing_vendor_documents(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_existing_vendor_documents(uuid, uuid) TO authenticated, service_role;

CREATE POLICY "Authorized users view existing vendor revalidations"
ON public.existing_vendor_revalidations FOR SELECT TO authenticated
USING (public.can_view_existing_vendor_revalidation((select auth.uid()), id));

CREATE POLICY "Authorized users view existing vendor documents"
ON public.existing_vendor_documents FOR SELECT TO authenticated
USING (public.can_view_existing_vendor_revalidation((select auth.uid()), revalidation_id));

CREATE POLICY "Authorized users view existing vendor approvals"
ON public.existing_vendor_approval_progress FOR SELECT TO authenticated
USING (public.can_view_existing_vendor_revalidation((select auth.uid()), revalidation_id));

CREATE POLICY "Authorized users view existing vendor events"
ON public.existing_vendor_revalidation_events FOR SELECT TO authenticated
USING (public.can_view_existing_vendor_revalidation((select auth.uid()), revalidation_id));

CREATE POLICY "Authorized users read existing vendor files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'existing-vendor-documents'
  AND public.can_view_existing_vendor_revalidation((select auth.uid()), ((storage.foldername(name))[1])::uuid)
);
CREATE POLICY "Vendors upload own existing vendor files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'existing-vendor-documents'
  AND public.can_edit_existing_vendor_documents((select auth.uid()), ((storage.foldername(name))[1])::uuid)
);
CREATE POLICY "Vendors update own existing vendor files"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'existing-vendor-documents'
  AND public.can_edit_existing_vendor_documents((select auth.uid()), ((storage.foldername(name))[1])::uuid)
)
WITH CHECK (
  bucket_id = 'existing-vendor-documents'
  AND public.can_edit_existing_vendor_documents((select auth.uid()), ((storage.foldername(name))[1])::uuid)
);
CREATE POLICY "Vendors delete own existing vendor files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'existing-vendor-documents'
  AND public.can_edit_existing_vendor_documents((select auth.uid()), ((storage.foldername(name))[1])::uuid)
);

INSERT INTO public.role_screen_permissions (role, screen_key, can_access, tenant_id)
SELECT src.role, 'vendor_invitations_new', src.can_access, src.tenant_id
FROM public.role_screen_permissions src
WHERE src.screen_key = 'vendor_invitations'
  AND NOT EXISTS (
    SELECT 1 FROM public.role_screen_permissions dst
    WHERE dst.role = src.role AND dst.screen_key = 'vendor_invitations_new'
      AND dst.tenant_id IS NOT DISTINCT FROM src.tenant_id
  );
INSERT INTO public.role_screen_permissions (role, screen_key, can_access, tenant_id)
SELECT src.role, 'vendor_invitations_existing', src.can_access, src.tenant_id
FROM public.role_screen_permissions src
WHERE src.screen_key = 'vendor_invitations'
  AND NOT EXISTS (
    SELECT 1 FROM public.role_screen_permissions dst
    WHERE dst.role = src.role AND dst.screen_key = 'vendor_invitations_existing'
      AND dst.tenant_id IS NOT DISTINCT FROM src.tenant_id
  );
INSERT INTO public.role_screen_permissions (role, screen_key, can_access, tenant_id)
SELECT src.role, 'existing_vendor_reconciliation', src.can_access, src.tenant_id
FROM public.role_screen_permissions src
WHERE src.screen_key = 'sap_sync'
  AND NOT EXISTS (
    SELECT 1 FROM public.role_screen_permissions dst
    WHERE dst.role = src.role AND dst.screen_key = 'existing_vendor_reconciliation'
      AND dst.tenant_id IS NOT DISTINCT FROM src.tenant_id
  );

INSERT INTO public.custom_role_screen_permissions (custom_role_id, screen_key, can_access)
SELECT src.custom_role_id, 'vendor_invitations_new', src.can_access
FROM public.custom_role_screen_permissions src
WHERE src.screen_key = 'vendor_invitations'
ON CONFLICT (custom_role_id, screen_key) DO NOTHING;
INSERT INTO public.custom_role_screen_permissions (custom_role_id, screen_key, can_access)
SELECT src.custom_role_id, 'vendor_invitations_existing', src.can_access
FROM public.custom_role_screen_permissions src
WHERE src.screen_key = 'vendor_invitations'
ON CONFLICT (custom_role_id, screen_key) DO NOTHING;
INSERT INTO public.custom_role_screen_permissions (custom_role_id, screen_key, can_access)
SELECT src.custom_role_id, 'existing_vendor_reconciliation', src.can_access
FROM public.custom_role_screen_permissions src
WHERE src.screen_key = 'sap_sync'
ON CONFLICT (custom_role_id, screen_key) DO NOTHING;
