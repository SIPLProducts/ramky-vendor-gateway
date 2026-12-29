CREATE OR REPLACE FUNCTION public.existing_vendor_comparison_value(source jsonb, field text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE paths text[]; result text; i integer;
BEGIN
 IF field = 'address' AND jsonb_typeof(source->'address') = 'object' THEN
  SELECT string_agg(btrim(v), ', ') INTO result FROM (VALUES
   (source#>>'{address,registeredAddress}'),(source#>>'{address,registeredAddressLine2}'),
   (source#>>'{address,registeredAddressLine3}'),(source#>>'{address,registeredAddressLine4}')
  ) AS lines(v) WHERE coalesce(btrim(v),'') <> '';
  IF coalesce(result,'') <> '' THEN RETURN result; END IF;
 END IF;
 CASE field
  WHEN 'legal_name' THEN paths := ARRAY['legal_name','legalName','name','organization.legalName','international.company.companyName','gst.name','gst.legalName','pan.name','pan.holderName'];
  WHEN 'trade_name' THEN paths := ARRAY['trade_name','tradeName','organization.tradeName','gst.trade_name','gst.tradeName'];
  WHEN 'pan' THEN paths := ARRAY['pan','statutory.pan','pan.number','pan.pan'];
  WHEN 'gstin' THEN paths := ARRAY['gstin','statutory.gstin','gst.gstin'];
  WHEN 'msme_number' THEN paths := ARRAY['msme_number','statutory.msmeNumber','udyamNumber','msme.msme','msme.udyamNumber'];
  WHEN 'account_number' THEN paths := ARRAY['account_number','accountNumber','bank.accountNumber','international.bank.accountNumber','bank.account'];
  WHEN 'ifsc_code' THEN paths := ARRAY['ifsc_code','ifsc','bank.ifscCode','international.bank.swiftCode','bank.ifsc'];
  WHEN 'email' THEN paths := ARRAY['email','address.registeredEmail','international.company.email1','contact.ceoEmail'];
  WHEN 'phone' THEN paths := ARRAY['phone','address.registeredPhone','international.company.contact1','contact.ceoPhone'];
  WHEN 'address' THEN paths := ARRAY['address','international.company.addressLine1'];
  WHEN 'city' THEN paths := ARRAY['city','address.registeredCity','international.company.city'];
  WHEN 'postal_code' THEN paths := ARRAY['postal_code','address.registeredPincode'];
  WHEN 'region' THEN paths := ARRAY['region','organization.state'];
  WHEN 'country' THEN paths := ARRAY['country','organization.country'];
  WHEN 'account_holder_name' THEN paths := ARRAY['account_holder_name','bank.accountHolderName'];
  WHEN 'msme_category' THEN paths := ARRAY['msme_category','msme.category'];
  WHEN 'material_group' THEN paths := ARRAY['material_group','organization.materialGroupVendor'];
  WHEN 'vendor_category' THEN paths := ARRAY['vendor_category','organization.vendorCategory'];
  WHEN 'location' THEN paths := ARRAY['location','organization.vendorLocation'];
  ELSE RETURN NULL;
 END CASE;
 FOR i IN 1..coalesce(array_length(paths,1),0) LOOP
  result := public.existing_vendor_json_text(source #> string_to_array(paths[i],'.'));
  IF result <> '' THEN RETURN result; END IF;
 END LOOP;
 RETURN '';
END $$;