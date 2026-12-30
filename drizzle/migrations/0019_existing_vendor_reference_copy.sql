ALTER TABLE public.existing_vendor_revalidations ADD COLUMN existing_vendor_ref_number text;
COMMENT ON COLUMN public.existing_vendor_revalidations.existing_vendor_ref_number IS 'Saved copy of the issued Reference Number for Existing Vendor submission; not an SAP vendor code or a separate sequence.';
CREATE OR REPLACE FUNCTION public.assign_existing_vendor_reference_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n bigint; t text;
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF OLD.reference_number IS NOT NULL THEN
   NEW.reference_number := OLD.reference_number;
   NEW.submit_ref_locked_at := OLD.submit_ref_locked_at;
   NEW.existing_vendor_ref_number := CASE WHEN OLD.submitted_at IS NOT NULL OR NEW.submitted_at IS NOT NULL THEN OLD.reference_number ELSE NULL END;
   RETURN NEW;
  END IF;
 END IF;
 NEW.existing_vendor_ref_number := NULL;
 IF NEW.reference_number IS NOT NULL OR NEW.submit_ref_locked_at IS NOT NULL OR NEW.submitted_at IS NULL THEN
  IF NEW.submitted_at IS NOT NULL THEN NEW.existing_vendor_ref_number := NEW.reference_number; END IF;
  RETURN NEW;
 END IF;
 n := nextval('public.existing_vendor_reference_seq'); t := n::text;
 NEW.reference_number := 'E' || lpad(t, greatest(5, length(t)), '0');
 NEW.existing_vendor_ref_number := NEW.reference_number;
 NEW.submit_ref_locked_at := NEW.submitted_at;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_existing_vendor_reference_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_existing_vendor_reference_number() TO service_role;
ALTER TABLE public.existing_vendor_revalidations DISABLE TRIGGER update_existing_vendor_revalidations_updated_at;
UPDATE public.existing_vendor_revalidations SET existing_vendor_ref_number = reference_number WHERE submitted_at IS NOT NULL AND reference_number IS NOT NULL;
ALTER TABLE public.existing_vendor_revalidations ENABLE TRIGGER update_existing_vendor_revalidations_updated_at;
CREATE OR REPLACE VIEW public.existing_vendor_review_summary WITH (security_invoker = true) AS
SELECT r.id,r.tenant_id,r.sap_vendor_code,r.bp_number,COALESCE(r.existing_vendor_name,r.vendor_name) AS vendor_name,r.existing_vendor_code,r.existing_vendor_name,r.reference_number,r.status,r.created_at,r.updated_at,r.submitted_at,r.acknowledged_at,r.acknowledged_by,r.acknowledgement_remark,r.dms_synced_at,
CASE WHEN (r.status='completed' AND r.dms_synced_at IS NOT NULL) OR public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) THEN 'Verified' ELSE 'Pending' END AS verification_status,
CASE WHEN r.acknowledged_at IS NOT NULL AND r.acknowledged_snapshot=public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results) THEN 'Acknowledged' ELSE 'Pending' END AS acknowledgement_status,
CASE WHEN r.dms_synced_at IS NOT NULL THEN 'Synced' ELSE 'Pending' END AS dms_status,t.name AS buyer_company,
CASE WHEN r.status='completed' AND r.dms_synced_at IS NOT NULL THEN 'Completed' WHEN public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) AND r.dms_synced_at IS NOT NULL THEN 'Completed' WHEN public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) THEN 'Pending DMS' ELSE 'Pending Review' END AS overall_status,
public.existing_vendor_verification_status(r.vendor_submitted_data,r.kyc_api_results) AS kyc_verification_status,r.existing_vendor_ref_number
FROM public.existing_vendor_revalidations r LEFT JOIN public.tenants t ON t.id=r.tenant_id
WHERE public.can_access_screen((SELECT auth.uid()),'existing_vendors',r.tenant_id);