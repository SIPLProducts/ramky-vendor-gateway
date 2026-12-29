ALTER TABLE public.existing_vendor_revalidations
 ADD COLUMN field_acknowledgements jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE FUNCTION public.existing_vendor_review_fields() RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT ARRAY['legal_name','trade_name','pan','gstin','msme_number','account_number','ifsc_code','email','phone','address','city','postal_code','region','country','account_holder_name','msme_category','material_group','vendor_category','location']::text[]
$$;

CREATE FUNCTION public.existing_vendor_json_text(value jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE
  WHEN value IS NULL OR jsonb_typeof(value) = 'null' THEN ''
  WHEN jsonb_typeof(value) = 'array' THEN coalesce((SELECT string_agg(btrim(item), ', ') FROM jsonb_array_elements_text(value) AS item), '')
  WHEN jsonb_typeof(value) IN ('string','number','boolean') THEN btrim(value #>> '{}')
  ELSE ''
 END
$$;

CREATE FUNCTION public.existing_vendor_comparison_value(source jsonb, field text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE paths text[][]; result text; i integer;
BEGIN
 IF field = 'address' AND jsonb_typeof(source->'address') = 'object' THEN
  SELECT string_agg(btrim(v), ', ') INTO result FROM (VALUES
   (source#>>'{address,registeredAddress}'),(source#>>'{address,registeredAddressLine2}'),
   (source#>>'{address,registeredAddressLine3}'),(source#>>'{address,registeredAddressLine4}')
  ) AS lines(v) WHERE coalesce(btrim(v),'') <> '';
  IF coalesce(result,'') <> '' THEN RETURN result; END IF;
 END IF;
 CASE field
  WHEN 'legal_name' THEN paths := ARRAY[ARRAY['legal_name'],ARRAY['legalName'],ARRAY['name'],ARRAY['organization','legalName'],ARRAY['international','company','companyName'],ARRAY['gst','name'],ARRAY['gst','legalName'],ARRAY['pan','name'],ARRAY['pan','holderName']];
  WHEN 'trade_name' THEN paths := ARRAY[ARRAY['trade_name'],ARRAY['tradeName'],ARRAY['organization','tradeName'],ARRAY['gst','trade_name'],ARRAY['gst','tradeName']];
  WHEN 'pan' THEN paths := ARRAY[ARRAY['pan'],ARRAY['statutory','pan'],ARRAY['pan','number'],ARRAY['pan','pan']];
  WHEN 'gstin' THEN paths := ARRAY[ARRAY['gstin'],ARRAY['statutory','gstin'],ARRAY['gst','gstin']];
  WHEN 'msme_number' THEN paths := ARRAY[ARRAY['msme_number'],ARRAY['statutory','msmeNumber'],ARRAY['udyamNumber'],ARRAY['msme','msme'],ARRAY['msme','udyamNumber']];
  WHEN 'account_number' THEN paths := ARRAY[ARRAY['account_number'],ARRAY['accountNumber'],ARRAY['bank','accountNumber'],ARRAY['international','bank','accountNumber'],ARRAY['bank','account']];
  WHEN 'ifsc_code' THEN paths := ARRAY[ARRAY['ifsc_code'],ARRAY['ifsc'],ARRAY['bank','ifscCode'],ARRAY['international','bank','swiftCode'],ARRAY['bank','ifsc']];
  WHEN 'email' THEN paths := ARRAY[ARRAY['email'],ARRAY['address','registeredEmail'],ARRAY['international','company','email1'],ARRAY['contact','ceoEmail']];
  WHEN 'phone' THEN paths := ARRAY[ARRAY['phone'],ARRAY['address','registeredPhone'],ARRAY['international','company','contact1'],ARRAY['contact','ceoPhone']];
  WHEN 'address' THEN paths := ARRAY[ARRAY['address'],ARRAY['international','company','addressLine1']];
  WHEN 'city' THEN paths := ARRAY[ARRAY['city'],ARRAY['address','registeredCity'],ARRAY['international','company','city']];
  WHEN 'postal_code' THEN paths := ARRAY[ARRAY['postal_code'],ARRAY['address','registeredPincode']];
  WHEN 'region' THEN paths := ARRAY[ARRAY['region'],ARRAY['organization','state']];
  WHEN 'country' THEN paths := ARRAY[ARRAY['country'],ARRAY['organization','country']];
  WHEN 'account_holder_name' THEN paths := ARRAY[ARRAY['account_holder_name'],ARRAY['bank','accountHolderName']];
  WHEN 'msme_category' THEN paths := ARRAY[ARRAY['msme_category'],ARRAY['msme','category']];
  WHEN 'material_group' THEN paths := ARRAY[ARRAY['material_group'],ARRAY['organization','materialGroupVendor']];
  WHEN 'vendor_category' THEN paths := ARRAY[ARRAY['vendor_category'],ARRAY['organization','vendorCategory']];
  WHEN 'location' THEN paths := ARRAY[ARRAY['location'],ARRAY['organization','vendorLocation']];
  ELSE RETURN NULL;
 END CASE;
 FOR i IN 1..coalesce(array_length(paths,1),0) LOOP
  result := public.existing_vendor_json_text(source #> paths[i]);
  IF result <> '' THEN RETURN result; END IF;
 END LOOP;
 RETURN '';
END $$;

CREATE FUNCTION public.existing_vendor_comparison_normalize(field text, value text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
 IF value IS NULL OR btrim(value) = '' THEN RETURN ''; END IF;
 IF field IN ('pan','gstin','msme_number','account_number','ifsc_code') THEN RETURN public.existing_vendor_normalized_identifier(value); END IF;
 RETURN upper(regexp_replace(btrim(value), '[[:space:]]+', ' ', 'g'));
END $$;

CREATE FUNCTION public.existing_vendor_field_comparison(sap jsonb, submitted jsonb, field text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE sap_value text; vendor_value text;
BEGIN
 IF field IS NULL OR NOT field = ANY(public.existing_vendor_review_fields()) THEN RAISE EXCEPTION 'Unsupported comparison field.'; END IF;
 sap_value := public.existing_vendor_comparison_normalize(field, public.existing_vendor_comparison_value(sap, field));
 vendor_value := public.existing_vendor_comparison_normalize(field, public.existing_vendor_comparison_value(submitted, field));
 IF sap_value = '' OR vendor_value = '' THEN RETURN 'Missing Data'; END IF;
 IF sap_value = vendor_value THEN RETURN 'Matched'; END IF;
 RETURN 'Different';
END $$;

CREATE FUNCTION public.existing_vendor_missing_review_fields(acknowledgements jsonb, review_identity text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT coalesce(array_agg(field), ARRAY[]::text[]) FROM unnest(public.existing_vendor_review_fields()) AS field
 WHERE jsonb_typeof(acknowledgements->field) IS DISTINCT FROM 'object'
 OR acknowledgements->field->>'review_identity' IS DISTINCT FROM review_identity
 OR coalesce(acknowledgements->field->>'acknowledged_at','') = ''
$$;

CREATE FUNCTION public.existing_vendor_data_verified(acknowledged_at timestamptz, acknowledged_snapshot text, review_identity text, acknowledgements jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT acknowledged_at IS NOT NULL AND acknowledged_snapshot IS NOT NULL AND acknowledged_snapshot = review_identity
 AND cardinality(public.existing_vendor_missing_review_fields(acknowledgements, review_identity)) = 0
$$;

CREATE FUNCTION public.existing_vendor_record_data_verified(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT coalesce((SELECT public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements)
 FROM public.existing_vendor_revalidations r WHERE r.id=_id),false)
$$;

CREATE OR REPLACE FUNCTION public.invalidate_existing_vendor_acknowledgement() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.current_sap_snapshot IS DISTINCT FROM OLD.current_sap_snapshot OR NEW.vendor_submitted_data IS DISTINCT FROM OLD.vendor_submitted_data OR NEW.kyc_api_results IS DISTINCT FROM OLD.kyc_api_results THEN
  NEW.acknowledged_at := NULL; NEW.acknowledged_by := NULL; NEW.acknowledgement_remark := NULL; NEW.acknowledged_snapshot := NULL;
  NEW.field_acknowledgements := '{}'::jsonb;
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION public.acknowledge_existing_vendor_field(_id uuid, _field text, _remark text, _expected_updated_at timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.existing_vendor_revalidations%ROWTYPE; uid uuid := auth.uid(); stamp timestamptz := now();
 comparison text; identity text; reviewer_name text; remark text; entry jsonb; existing jsonb; new_updated_at timestamptz;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to acknowledge vendor data.'; END IF;
 IF _field IS NULL OR NOT _field = ANY(public.existing_vendor_review_fields()) THEN RAISE EXCEPTION 'Unsupported comparison field.'; END IF;
 SELECT * INTO r FROM public.existing_vendor_revalidations WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT public.can_view_existing_vendor_revalidation(uid,_id) OR NOT public.can_access_screen(uid,'existing_vendor_reconciliation',r.tenant_id) THEN RAISE EXCEPTION 'You do not have permission to acknowledge this vendor.'; END IF;
 IF r.status NOT IN ('reconciliation_pending','under_review') THEN RAISE EXCEPTION 'This record is not open for acknowledgement.'; END IF;
 identity := public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results);
 existing := r.field_acknowledgements->_field;
 IF jsonb_typeof(existing) = 'object' AND existing->>'review_identity' = identity AND coalesce(existing->>'acknowledged_at','') <> '' THEN
  RETURN jsonb_build_object('success',true,'field',_field,'acknowledgement',existing,'updated_at',r.updated_at);
 END IF;
 IF _expected_updated_at IS NULL OR r.updated_at IS DISTINCT FROM _expected_updated_at THEN RAISE EXCEPTION 'Vendor data changed. Refresh the comparison before acknowledging.'; END IF;
 comparison := public.existing_vendor_field_comparison(r.current_sap_snapshot,r.vendor_submitted_data,_field);
 SELECT coalesce(nullif(btrim(p.full_name),''),nullif(btrim(p.email),''),'Authorized reviewer') INTO reviewer_name FROM public.profiles p WHERE p.id=uid;
 reviewer_name := coalesce(reviewer_name,'Authorized reviewer');
 IF comparison = 'Matched' THEN
  remark := 'Acknowledged by ' || reviewer_name;
 ELSE
  IF _remark IS NULL OR btrim(_remark) = '' OR length(_remark) > 4000 THEN RAISE EXCEPTION 'A remark of 1 to 4000 characters is required for Different or Missing Data fields.'; END IF;
  remark := btrim(_remark);
 END IF;
 entry := jsonb_build_object('field',_field,'comparison',comparison,'remark',remark,'acknowledged_by',uid,'acknowledged_by_name',reviewer_name,'acknowledged_at',stamp,'review_identity',identity);
 UPDATE public.existing_vendor_revalidations SET field_acknowledgements=coalesce(field_acknowledgements,'{}'::jsonb) || jsonb_build_object(_field,entry),updated_by=uid WHERE id=_id RETURNING updated_at INTO new_updated_at;
 INSERT INTO public.existing_vendor_revalidation_events(revalidation_id,action,acted_by,comments,details) VALUES (_id,'field_acknowledged',uid,remark,jsonb_build_object('field',_field,'comparison',comparison,'acknowledged_at',stamp));
 RETURN jsonb_build_object('success',true,'field',_field,'acknowledgement',entry,'updated_at',new_updated_at);
END $$;

CREATE OR REPLACE FUNCTION public.acknowledge_existing_vendor(_id uuid, _remark text, _expected_updated_at timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.existing_vendor_revalidations%ROWTYPE; uid uuid := auth.uid(); stamp timestamptz := now(); identity text; missing text[];
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to acknowledge vendor data.'; END IF;
 IF _remark IS NULL OR btrim(_remark) = '' OR length(_remark) > 4000 THEN RAISE EXCEPTION 'A remark of 1 to 4000 characters is required.'; END IF;
 SELECT * INTO r FROM public.existing_vendor_revalidations WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT public.can_view_existing_vendor_revalidation(uid,_id) OR NOT public.can_access_screen(uid,'existing_vendor_reconciliation',r.tenant_id) THEN RAISE EXCEPTION 'You do not have permission to acknowledge this vendor.'; END IF;
 IF r.status NOT IN ('reconciliation_pending','under_review') THEN RAISE EXCEPTION 'This record is not open for acknowledgement.'; END IF;
 identity := public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results);
 IF public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,identity,r.field_acknowledgements) THEN RETURN jsonb_build_object('success',true,'acknowledged_at',r.acknowledged_at,'updated_at',r.updated_at); END IF;
 IF _expected_updated_at IS NULL OR r.updated_at IS DISTINCT FROM _expected_updated_at THEN RAISE EXCEPTION 'Vendor data changed. Refresh the comparison before acknowledging.'; END IF;
 missing := public.existing_vendor_missing_review_fields(r.field_acknowledgements,identity);
 IF cardinality(missing) > 0 THEN RAISE EXCEPTION 'Acknowledge all comparison fields before the overall acknowledgement. Missing: %', array_to_string(missing,', '); END IF;
 UPDATE public.existing_vendor_revalidations SET acknowledged_at=stamp,acknowledged_by=uid,acknowledgement_remark=btrim(_remark),acknowledged_snapshot=identity,updated_by=uid WHERE id=_id;
 INSERT INTO public.existing_vendor_revalidation_events(revalidation_id,action,acted_by,comments,details) VALUES (_id,'data_acknowledged',uid,btrim(_remark),jsonb_build_object('acknowledged_at',stamp));
 RETURN jsonb_build_object('success',true,'acknowledged_at',stamp);
END $$;

CREATE OR REPLACE VIEW public.existing_vendor_review_summary WITH (security_invoker = true) AS
 SELECT r.id,r.tenant_id,r.sap_vendor_code,r.bp_number,coalesce(r.existing_vendor_name,r.vendor_name) AS vendor_name,r.existing_vendor_code,r.existing_vendor_name,r.reference_number,r.status,r.created_at,r.updated_at,r.submitted_at,r.acknowledged_at,r.acknowledged_by,r.acknowledgement_remark,r.dms_synced_at,
 CASE WHEN (r.status='completed' AND r.dms_synced_at IS NOT NULL) OR public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) THEN 'Verified' ELSE 'Pending' END AS verification_status,
 CASE WHEN r.acknowledged_at IS NOT NULL AND r.acknowledged_snapshot=public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results) THEN 'Acknowledged' ELSE 'Pending' END AS acknowledgement_status,
 CASE WHEN r.dms_synced_at IS NOT NULL THEN 'Synced' ELSE 'Pending' END AS dms_status,t.name AS buyer_company,
 CASE WHEN r.status='completed' AND r.dms_synced_at IS NOT NULL THEN 'Completed'
  WHEN public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) AND r.dms_synced_at IS NOT NULL THEN 'Completed'
  WHEN public.existing_vendor_data_verified(r.acknowledged_at,r.acknowledged_snapshot,public.existing_vendor_review_identity(r.current_sap_snapshot,r.vendor_submitted_data,r.kyc_api_results),r.field_acknowledgements) THEN 'Pending DMS'
  ELSE 'Pending Review' END AS overall_status,
 public.existing_vendor_verification_status(r.vendor_submitted_data,r.kyc_api_results) AS kyc_verification_status
 FROM public.existing_vendor_revalidations r LEFT JOIN public.tenants t ON t.id=r.tenant_id
 WHERE public.can_access_screen((select auth.uid()),'existing_vendors',r.tenant_id);

REVOKE ALL ON FUNCTION public.existing_vendor_review_fields(), public.existing_vendor_json_text(jsonb), public.existing_vendor_comparison_value(jsonb,text), public.existing_vendor_comparison_normalize(text,text), public.existing_vendor_field_comparison(jsonb,jsonb,text), public.existing_vendor_missing_review_fields(jsonb,text), public.existing_vendor_data_verified(timestamptz,text,text,jsonb), public.existing_vendor_record_data_verified(uuid), public.acknowledge_existing_vendor_field(uuid,text,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.existing_vendor_review_fields(), public.existing_vendor_json_text(jsonb), public.existing_vendor_comparison_value(jsonb,text), public.existing_vendor_comparison_normalize(text,text), public.existing_vendor_field_comparison(jsonb,jsonb,text), public.existing_vendor_missing_review_fields(jsonb,text), public.existing_vendor_data_verified(timestamptz,text,text,jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.existing_vendor_record_data_verified(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.acknowledge_existing_vendor_field(uuid,text,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_existing_vendor(uuid,text,timestamptz) TO authenticated;