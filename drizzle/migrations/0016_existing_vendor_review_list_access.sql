CREATE OR REPLACE FUNCTION public.existing_vendor_verification_status(submitted jsonb, results jsonb) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE pan text; account text; ifsc text; gst text; msme text; gst_applicable boolean; msme_applicable boolean;
BEGIN
 pan := public.existing_vendor_normalized_identifier(coalesce(submitted#>>'{statutory,pan}',submitted->>'pan',submitted#>>'{pan,number}'));
 account := public.existing_vendor_normalized_identifier(coalesce(submitted#>>'{bank,accountNumber}',submitted->>'account_number',submitted#>>'{international,bank,accountNumber}'));
 ifsc := public.existing_vendor_normalized_identifier(coalesce(submitted#>>'{bank,ifscCode}',submitted->>'ifsc_code',submitted#>>'{bank,ifsc}'));
 gst := public.existing_vendor_normalized_identifier(coalesce(submitted#>>'{statutory,gstin}',submitted->>'gstin',submitted#>>'{gst,gstin}'));
 msme := public.existing_vendor_normalized_identifier(coalesce(submitted#>>'{statutory,msmeNumber}',submitted->>'msme_number',submitted#>>'{msme,udyamNumber}'));
 IF submitted->>'vendorType' = 'international' THEN RETURN 'Pending'; END IF;
 gst_applicable := coalesce(submitted#>>'{statutory,isGstRegistered}',submitted->>'isGstRegistered',submitted#>>'{gst,registered}') IS DISTINCT FROM 'false';
 msme_applicable := coalesce(submitted#>>'{statutory,isMsmeRegistered}',submitted->>'isMsmeRegistered',submitted#>>'{msme,registered}') IS DISTINCT FROM 'false';
 IF pan = '' OR account = '' OR ifsc = '' OR results#>'{pan,verified}' IS DISTINCT FROM 'true'::jsonb OR results#>'{bank,verified}' IS DISTINCT FROM 'true'::jsonb THEN RETURN 'Pending'; END IF;
 IF pan <> public.existing_vendor_evidence_value(results->'pan',ARRAY['pan','number']) OR account <> public.existing_vendor_evidence_value(results->'bank',ARRAY['account','accountNumber']) OR ifsc <> public.existing_vendor_evidence_value(results->'bank',ARRAY['ifsc','ifsc_code','ifscCode']) THEN RETURN 'Pending'; END IF;
 IF gst_applicable AND (gst = '' OR results#>'{gst,verified}' IS DISTINCT FROM 'true'::jsonb OR gst <> public.existing_vendor_evidence_value(results->'gst',ARRAY['gstin'])) THEN RETURN 'Pending'; END IF;
 IF msme_applicable AND (msme = '' OR results#>'{msme,verified}' IS DISTINCT FROM 'true'::jsonb OR msme <> public.existing_vendor_evidence_value(results->'msme',ARRAY['msme','udyamNumber'])) THEN RETURN 'Pending'; END IF;
 RETURN 'Verified';
END $$;
CREATE OR REPLACE FUNCTION public.can_access_screen(_user_id uuid, _screen_key text, _tenant_id uuid DEFAULT NULL::uuid)
 RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_key text; v_value boolean; v_has_custom boolean;
BEGIN
 IF _user_id IS NULL THEN RETURN false; END IF;
 SELECT EXISTS (SELECT 1 FROM public.user_custom_roles WHERE user_id = _user_id) INTO v_has_custom;
 FOREACH v_key IN ARRAY ARRAY[_screen_key, CASE _screen_key WHEN 'vendor_invitations_new' THEN 'vendor_invitations' WHEN 'vendor_invitations_existing' THEN 'vendor_invitations' WHEN 'existing_vendor_reconciliation' THEN 'sap_sync' ELSE NULL END] LOOP
  IF v_key IS NULL THEN CONTINUE; END IF;
  SELECT p.can_access INTO v_value FROM public.user_custom_roles ucr JOIN public.custom_roles cr ON cr.id=ucr.custom_role_id AND cr.is_active=true JOIN public.custom_role_screen_permissions p ON p.custom_role_id=cr.id WHERE ucr.user_id=_user_id AND p.screen_key=v_key AND (_tenant_id IS NULL OR cr.tenant_id IS NULL OR cr.tenant_id=_tenant_id) ORDER BY p.can_access DESC LIMIT 1;
  IF FOUND THEN RETURN COALESCE(v_value,false); END IF;
  SELECT rp.can_access INTO v_value FROM public.user_roles ur JOIN public.role_screen_permissions rp ON rp.role=ur.role WHERE ur.user_id=_user_id AND rp.screen_key=v_key AND (ur.role <> 'approver' OR NOT v_has_custom) AND ((_tenant_id IS NULL AND rp.tenant_id IS NULL) OR rp.tenant_id=_tenant_id) ORDER BY rp.can_access DESC LIMIT 1;
  IF FOUND THEN RETURN COALESCE(v_value,false); END IF;
  IF _tenant_id IS NOT NULL THEN
   SELECT rp.can_access INTO v_value FROM public.user_roles ur JOIN public.role_screen_permissions rp ON rp.role=ur.role WHERE ur.user_id=_user_id AND rp.screen_key=v_key AND rp.tenant_id IS NULL AND (ur.role <> 'approver' OR NOT v_has_custom) ORDER BY rp.can_access DESC LIMIT 1;
   IF FOUND THEN RETURN COALESCE(v_value,false); END IF;
  END IF;
 END LOOP;
 IF _screen_key='existing_vendors' THEN RETURN public.can_access_screen(_user_id,'existing_vendor_reconciliation',_tenant_id); END IF;
 RETURN false;
END $$;
CREATE OR REPLACE VIEW public.existing_vendor_review_summary WITH (security_invoker = true) AS
 SELECT r.id,r.tenant_id,r.sap_vendor_code,r.bp_number,coalesce(r.existing_vendor_name,r.vendor_name) AS vendor_name,r.existing_vendor_code,r.existing_vendor_name,r.reference_number,r.status,r.created_at,r.updated_at,r.submitted_at,r.acknowledged_at,r.acknowledged_by,r.acknowledgement_remark,r.dms_synced_at,
 public.existing_vendor_verification_status(r.vendor_submitted_data,r.kyc_api_results) AS verification_status,
 CASE WHEN r.acknowledged_at IS NOT NULL AND r.acknowledged_snapshot=public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results) THEN 'Acknowledged' ELSE 'Pending' END AS acknowledgement_status,
 CASE WHEN r.dms_synced_at IS NOT NULL THEN 'Synced' ELSE 'Pending' END AS dms_status,t.name AS buyer_company
 FROM public.existing_vendor_revalidations r LEFT JOIN public.tenants t ON t.id=r.tenant_id
 WHERE public.can_access_screen((select auth.uid()),'existing_vendors',r.tenant_id);
