-- Runs only in an isolated local fixture database; never run against Cloud or Quality/Production.
INSERT INTO public.existing_vendor_revalidations(id,tenant_id,created_by) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111');
SELECT test_assert((SELECT reference_number IS NULL FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'draft has no reference');
UPDATE existing_vendor_revalidations SET status='under_review',submitted_at=now() WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT test_assert((SELECT reference_number='E00001' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'first successful submission E00001');
UPDATE existing_vendor_revalidations SET submitted_at=now()+interval '1 day',status='reconciliation_pending' WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT test_assert((SELECT reference_number='E00001' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'resubmission keeps E00001');
UPDATE existing_vendor_revalidations SET submitted_at=now() WHERE id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
SELECT test_assert((SELECT reference_number='20261216001' FROM existing_vendor_revalidations WHERE id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),'legacy reference preserved');
SELECT test_assert((SELECT count(*)=0 FROM vendor_reference_counters),'Existing Vendor never consumes New Vendor counter');
INSERT INTO vendors(status) VALUES('buyer_review');
SELECT test_assert((SELECT reference_number=to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYYMMDD')||'001' FROM vendors LIMIT 1),'New Vendor keeps daily numbering');
INSERT INTO existing_vendor_revalidations(submitted_at) VALUES(now());
SELECT test_assert((SELECT count(*)=1 FROM existing_vendor_revalidations WHERE reference_number='E00002'),'next successful submission E00002');
SELECT setval('existing_vendor_reference_seq',99999,false);
INSERT INTO existing_vendor_revalidations(submitted_at) VALUES(now()),(now());
SELECT test_assert((SELECT count(*)=2 FROM existing_vendor_revalidations WHERE reference_number IN('E99999','E100000')),'large references do not truncate');
SELECT test_assert(existing_vendor_verification_status('{}','{}')='Pending','missing evidence pending');
SELECT test_assert(existing_vendor_verification_status('{"vendorType":"international"}','{}')='Pending','no invented international verification');
SELECT test_assert(existing_vendor_verification_status('{"statutory":{"pan":"ABC123","isGstRegistered":false,"isMsmeRegistered":false},"bank":{"accountNumber":"12345678","ifscCode":"IFSC123"}}','{"pan":{"verified":true,"input":{"pan":"abc123"}},"bank":{"verified":true,"input":{"account":"12345678","ifsc":"IFSC123"}}}')='Verified','applicable matching evidence verified');
SELECT test_assert(existing_vendor_verification_status('{"pan":"ABC123","account_number":"12345678","ifsc_code":"IFSC123","isGstRegistered":false,"isMsmeRegistered":false}','{"pan":{"verified":"true","input":{"pan":"ABC123"}},"bank":{"verified":true,"input":{"account":"12345678","ifsc":"IFSC123"}}}')='Pending','text true is not verified');
SELECT test_assert(existing_vendor_verification_status('{"pan":"ABC123","account_number":"87654321","ifsc_code":"IFSC123","isGstRegistered":false,"isMsmeRegistered":false}','{"pan":{"verified":true,"input":{"pan":"ABC123"}},"bank":{"verified":true,"input":{"account":"12345678","ifsc":"IFSC123"}}}')='Pending','changed identifiers pending');
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SELECT test_assert(can_access_screen(auth.uid(),'existing_vendors','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'inherit reconciliation list permission');
SELECT test_assert((SELECT count(*)=5 FROM existing_vendor_review_summary),'view applies screen access and row visibility');
SELECT test_assert((SELECT cardinality(public.existing_vendor_missing_review_fields(field_acknowledgements,public.existing_vendor_review_identity(current_sap_snapshot,vendor_submitted_data,kyc_api_results)))=19 FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'missing field helper requires nineteen receipts');
SELECT test_assert((SELECT NOT public.existing_vendor_data_verified(acknowledged_at,acknowledged_snapshot,public.existing_vendor_review_identity(current_sap_snapshot,vendor_submitted_data,kyc_api_results),field_acknowledgements) FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'unacknowledged record is not data verified');
DO $$ BEGIN
 BEGIN PERFORM acknowledge_existing_vendor('dddddddd-dddd-4ddd-8ddd-dddddddddddd',' ',now()); RAISE EXCEPTION 'FAIL: empty remark accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
 BEGIN PERFORM acknowledge_existing_vendor('dddddddd-dddd-4ddd-8ddd-dddddddddddd','review',now()-interval '1 day'); RAISE EXCEPTION 'FAIL: stale version accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
 BEGIN PERFORM acknowledge_existing_vendor('dddddddd-dddd-4ddd-8ddd-dddddddddddd','review',(SELECT updated_at FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd')); RAISE EXCEPTION 'FAIL: overall acknowledgement bypassed fields'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
UPDATE existing_vendor_revalidations SET current_sap_snapshot='{"pan":"ABC123"}',vendor_submitted_data='{"pan":"ABC123"}' WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SET ROLE authenticated;
SELECT acknowledge_existing_vendor_field(id,'pan','',updated_at) FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT test_assert((SELECT field_acknowledgements->'pan'->>'remark'='Acknowledged by Fixture Reviewer' AND field_acknowledgements->'pan'->>'comparison'='Matched' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'matched field stores automatic reviewer remark');
DO $$ BEGIN
 BEGIN PERFORM acknowledge_existing_vendor_field('dddddddd-dddd-4ddd-8ddd-dddddddddddd','gstin','',(SELECT updated_at FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd')); RAISE EXCEPTION 'FAIL: missing-data remark was not required'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
DO $$
DECLARE f text; v timestamptz; c text;
BEGIN
 FOREACH f IN ARRAY public.existing_vendor_review_fields() LOOP
  IF f = 'pan' THEN CONTINUE; END IF;
  SELECT updated_at,public.existing_vendor_field_comparison(current_sap_snapshot,vendor_submitted_data,f) INTO v,c FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  PERFORM public.acknowledge_existing_vendor_field('dddddddd-dddd-4ddd-8ddd-dddddddddddd',f,CASE WHEN c='Matched' THEN '' ELSE 'Reviewed '||f END,v);
 END LOOP;
END $$;
SELECT test_assert((SELECT (SELECT count(*) FROM jsonb_object_keys(field_acknowledgements))=19 FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'all nineteen fields acknowledged');
SELECT acknowledge_existing_vendor(id,'Reviewed without changing data',updated_at) FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT acknowledge_existing_vendor(id,'duplicate click',updated_at) FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT test_assert((SELECT acknowledged_at IS NOT NULL AND acknowledgement_remark='Reviewed without changing data' AND status='reconciliation_pending' AND kyc_api_results='{}' AND reconciliation_decisions='{}' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'overall acknowledgement records review only');
SELECT test_assert((SELECT overall_status='Pending DMS' FROM existing_vendor_review_summary WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'verified data without DMS is pending DMS');
RESET ROLE;
SELECT test_assert((SELECT count(*)=1 FROM existing_vendor_revalidation_events WHERE action='data_acknowledged'),'duplicate click does not create duplicate event');
SELECT test_assert((SELECT count(*)=19 FROM existing_vendor_revalidation_events WHERE action='field_acknowledged'),'field events recorded once');
UPDATE existing_vendor_revalidations SET current_sap_snapshot='{"pan":"changed"}' WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SELECT test_assert((SELECT acknowledged_at IS NULL AND acknowledged_snapshot IS NULL AND field_acknowledgements='{}' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'SAP changes invalidate field and overall acknowledgement');
INSERT INTO role_screen_permissions VALUES('admin','existing_vendors',false,NULL);
SET ROLE authenticated;
SELECT test_assert(NOT can_access_screen(auth.uid(),'existing_vendors','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'explicit list deny wins');
SELECT test_assert((SELECT count(*)=0 FROM existing_vendor_review_summary),'denied screen cannot query summary');
SELECT set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',false);
SELECT test_assert((SELECT count(*)=0 FROM existing_vendor_review_summary),'outsider sees no records');
DO $$ BEGIN
 BEGIN PERFORM acknowledge_existing_vendor('dddddddd-dddd-4ddd-8ddd-dddddddddddd','unauthorized',now()); RAISE EXCEPTION 'FAIL: unauthorized acknowledgement accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
 BEGIN PERFORM nextval('public.existing_vendor_reference_seq'); RAISE EXCEPTION 'FAIL: caller can consume sequence'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
UPDATE existing_vendor_revalidations SET status='completed' WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
DO $$ BEGIN
 BEGIN PERFORM acknowledge_existing_vendor('dddddddd-dddd-4ddd-8ddd-dddddddddddd','closed',(SELECT updated_at FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd')); RAISE EXCEPTION 'FAIL: closed acknowledgement accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
SELECT 'SQL verification, reference and acknowledgement checks passed' AS result;
