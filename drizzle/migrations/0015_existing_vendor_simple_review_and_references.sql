CREATE SEQUENCE public.existing_vendor_reference_seq AS bigint START WITH 1;
REVOKE ALL ON SEQUENCE public.existing_vendor_reference_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.existing_vendor_reference_seq TO service_role;
SELECT setval('public.existing_vendor_reference_seq', COALESCE((SELECT max(substring(reference_number from 2)::bigint) FROM public.existing_vendor_revalidations WHERE reference_number ~ '^E[0-9]+$'), 0) + 1, false);
CREATE OR REPLACE FUNCTION public.assign_existing_vendor_reference_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n bigint; t text;
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF OLD.reference_number IS NOT NULL THEN NEW.reference_number := OLD.reference_number; NEW.submit_ref_locked_at := OLD.submit_ref_locked_at; RETURN NEW; END IF;
 END IF;
 IF NEW.reference_number IS NOT NULL OR NEW.submit_ref_locked_at IS NOT NULL OR NEW.submitted_at IS NULL THEN RETURN NEW; END IF;
 n := nextval('public.existing_vendor_reference_seq'); t := n::text;
 NEW.reference_number := 'E' || lpad(t, greatest(5, length(t)), '0');
 NEW.submit_ref_locked_at := NEW.submitted_at;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_existing_vendor_reference_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_existing_vendor_reference_number() TO service_role;
ALTER TABLE public.existing_vendor_revalidations
 ADD COLUMN acknowledged_at timestamptz,
 ADD COLUMN acknowledged_by uuid,
 ADD COLUMN acknowledgement_remark text,
 ADD COLUMN acknowledged_snapshot text;
CREATE INDEX existing_vendor_acknowledged_by_idx ON public.existing_vendor_revalidations(acknowledged_by);
CREATE INDEX existing_vendor_created_id_idx ON public.existing_vendor_revalidations(created_at DESC, id DESC);
CREATE FUNCTION public.existing_vendor_review_identity(sap jsonb, submitted jsonb, kyc jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT md5(jsonb_build_object('sap',sap,'submitted',submitted,'kyc',kyc)::text) $$;
CREATE FUNCTION public.invalidate_existing_vendor_acknowledgement() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.current_sap_snapshot IS DISTINCT FROM OLD.current_sap_snapshot OR NEW.vendor_submitted_data IS DISTINCT FROM OLD.vendor_submitted_data OR NEW.kyc_api_results IS DISTINCT FROM OLD.kyc_api_results THEN
  NEW.acknowledged_at := NULL; NEW.acknowledged_by := NULL; NEW.acknowledgement_remark := NULL; NEW.acknowledged_snapshot := NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER invalidate_existing_vendor_acknowledgement BEFORE UPDATE ON public.existing_vendor_revalidations FOR EACH ROW EXECUTE FUNCTION public.invalidate_existing_vendor_acknowledgement();
CREATE FUNCTION public.existing_vendor_normalized_identifier(value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT upper(regexp_replace(btrim(coalesce(value,'')), '[[:space:]-]+', '', 'g')) $$;
CREATE FUNCTION public.existing_vendor_evidence_value(entry jsonb, keys text[]) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE k text; v text;
BEGIN
 IF jsonb_typeof(entry->'value') IN ('string','number') THEN v := entry->>'value'; IF btrim(v) <> '' THEN RETURN public.existing_vendor_normalized_identifier(v); END IF; END IF;
 FOREACH k IN ARRAY keys LOOP
  v := coalesce(nullif(entry#>>ARRAY['input',k],''),nullif(entry#>>ARRAY['data',k],''));
  IF v IS NOT NULL AND btrim(v) <> '' THEN RETURN public.existing_vendor_normalized_identifier(v); END IF;
 END LOOP;
 RETURN '';
END $$;
CREATE FUNCTION public.existing_vendor_verification_status(submitted jsonb, results jsonb) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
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
 IF pan = '' OR account = '' OR ifsc = '' OR results#>>'{pan,verified}' IS DISTINCT FROM 'true' OR results#>>'{bank,verified}' IS DISTINCT FROM 'true' THEN RETURN 'Pending'; END IF;
 IF pan <> public.existing_vendor_evidence_value(results->'pan',ARRAY['pan','number']) OR account <> public.existing_vendor_evidence_value(results->'bank',ARRAY['account','accountNumber']) OR ifsc <> public.existing_vendor_evidence_value(results->'bank',ARRAY['ifsc','ifsc_code','ifscCode']) THEN RETURN 'Pending'; END IF;
 IF gst_applicable AND (gst = '' OR results#>>'{gst,verified}' IS DISTINCT FROM 'true' OR gst <> public.existing_vendor_evidence_value(results->'gst',ARRAY['gstin'])) THEN RETURN 'Pending'; END IF;
 IF msme_applicable AND (msme = '' OR results#>>'{msme,verified}' IS DISTINCT FROM 'true' OR msme <> public.existing_vendor_evidence_value(results->'msme',ARRAY['msme','udyamNumber'])) THEN RETURN 'Pending'; END IF;
 RETURN 'Verified';
END $$;
REVOKE ALL ON FUNCTION public.existing_vendor_review_identity(jsonb,jsonb,jsonb), public.existing_vendor_normalized_identifier(text), public.existing_vendor_evidence_value(jsonb,text[]), public.existing_vendor_verification_status(jsonb,jsonb), public.invalidate_existing_vendor_acknowledgement() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.existing_vendor_review_identity(jsonb,jsonb,jsonb), public.existing_vendor_normalized_identifier(text), public.existing_vendor_evidence_value(jsonb,text[]), public.existing_vendor_verification_status(jsonb,jsonb) TO authenticated, service_role;
CREATE VIEW public.existing_vendor_review_summary WITH (security_invoker = true) AS
 SELECT r.id,r.tenant_id,r.sap_vendor_code,r.bp_number,coalesce(r.existing_vendor_name,r.vendor_name) AS vendor_name,r.existing_vendor_code,r.existing_vendor_name,r.reference_number,r.status,r.created_at,r.updated_at,r.submitted_at,r.acknowledged_at,r.acknowledged_by,r.acknowledgement_remark,r.dms_synced_at,
 public.existing_vendor_verification_status(r.vendor_submitted_data,r.kyc_api_results) AS verification_status,
 CASE WHEN r.acknowledged_at IS NOT NULL AND r.acknowledged_snapshot = public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results) THEN 'Acknowledged' ELSE 'Pending' END AS acknowledgement_status,
 CASE WHEN r.dms_synced_at IS NOT NULL THEN 'Synced' ELSE 'Pending' END AS dms_status,
 t.name AS buyer_company
 FROM public.existing_vendor_revalidations r LEFT JOIN public.tenants t ON t.id=r.tenant_id;
GRANT SELECT ON public.existing_vendor_review_summary TO authenticated, service_role;
REVOKE ALL ON public.existing_vendor_review_summary FROM anon;
CREATE FUNCTION public.acknowledge_existing_vendor(_id uuid, _remark text, _expected_updated_at timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.existing_vendor_revalidations%ROWTYPE; uid uuid := auth.uid(); stamp timestamptz := now();
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to acknowledge vendor data.'; END IF;
 IF _remark IS NULL OR btrim(_remark) = '' OR length(_remark) > 4000 THEN RAISE EXCEPTION 'A remark of 1 to 4000 characters is required.'; END IF;
 SELECT * INTO r FROM public.existing_vendor_revalidations WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT public.can_view_existing_vendor_revalidation(uid,_id) OR NOT public.can_access_screen(uid,'existing_vendor_reconciliation',r.tenant_id) THEN RAISE EXCEPTION 'You do not have permission to acknowledge this vendor.'; END IF;
 IF r.status NOT IN ('reconciliation_pending','under_review') THEN RAISE EXCEPTION 'This record is not open for acknowledgement.'; END IF;
 IF r.acknowledged_at IS NOT NULL AND r.acknowledged_snapshot = public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results) THEN RETURN jsonb_build_object('success',true,'acknowledged_at',r.acknowledged_at); END IF;
 IF _expected_updated_at IS NULL OR r.updated_at IS DISTINCT FROM _expected_updated_at THEN RAISE EXCEPTION 'Vendor data changed. Refresh the comparison before acknowledging.'; END IF;
 UPDATE public.existing_vendor_revalidations SET acknowledged_at=stamp,acknowledged_by=uid,acknowledgement_remark=btrim(_remark),acknowledged_snapshot=public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),updated_by=uid WHERE id=_id;
 INSERT INTO public.existing_vendor_revalidation_events(revalidation_id,action,acted_by,comments,details) VALUES (_id,'data_acknowledged',uid,btrim(_remark),jsonb_build_object('acknowledged_at',stamp));
 RETURN jsonb_build_object('success',true,'acknowledged_at',stamp);
END $$;
REVOKE ALL ON FUNCTION public.acknowledge_existing_vendor(uuid,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acknowledge_existing_vendor(uuid,text,timestamptz) TO authenticated;