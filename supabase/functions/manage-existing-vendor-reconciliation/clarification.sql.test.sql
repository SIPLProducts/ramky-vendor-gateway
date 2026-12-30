-- Isolated PostgreSQL fixture only; never run against live vendors.
ALTER TABLE existing_vendor_revalidations ADD COLUMN invitation_id uuid, ADD COLUMN buyer_user_id uuid, ADD COLUMN vendor_user_id uuid, ADD COLUMN clarification_fields text[], ADD COLUMN clarification_comments text;
ALTER TABLE existing_vendor_revalidation_events ADD COLUMN from_status text, ADD COLUMN to_status text;
CREATE TABLE vendor_invitations(id uuid,created_on_behalf boolean,onboarding_type text,created_by uuid,expires_at timestamptz);
CREATE FUNCTION user_belongs_to_tenant(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION is_admin_like(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
INSERT INTO existing_vendor_revalidations(id,tenant_id,created_by,status,submitted_at,current_sap_snapshot,vendor_submitted_data,clarification_fields,clarification_comments)
VALUES('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','clarification_pending',now(),'{"pan":"ABC123"}','{"pan":"ABC123"}',ARRAY['pan'],'Historical remark');
CREATE TEMP TABLE before_retirement AS SELECT * FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
\ir ../../../drizzle/migrations/0020_retire_existing_vendor_clarification.sql
SELECT test_assert((SELECT count(*)=0 FROM existing_vendor_revalidations WHERE status='clarification_pending'),'all clarification records migrated');
SELECT test_assert((SELECT r.status='reconciliation_pending' AND r.reference_number=b.reference_number AND r.existing_vendor_ref_number=b.existing_vendor_ref_number AND r.current_sap_snapshot=b.current_sap_snapshot AND r.vendor_submitted_data=b.vendor_submitted_data AND r.clarification_comments=b.clarification_comments FROM existing_vendor_revalidations r JOIN before_retirement b USING(id)),'migration preserves references, saved data and historical remarks');
SELECT test_assert((SELECT count(*)=1 FROM existing_vendor_revalidation_events WHERE action='clarification_retired'),'retirement is audited');
DO $$ BEGIN
 BEGIN INSERT INTO existing_vendor_revalidations(status) VALUES('clarification_pending'); RAISE EXCEPTION 'FAIL: retired status inserted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Clarification is no longer supported%' THEN RAISE; END IF; END;
 BEGIN UPDATE existing_vendor_revalidations SET status='clarification_pending' WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'; RAISE EXCEPTION 'FAIL: retired status updated'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Clarification is no longer supported%' THEN RAISE; END IF; END;
END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SELECT acknowledge_existing_vendor_field(id,'pan','',updated_at) FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
SELECT test_assert((SELECT field_acknowledgements->'pan'->>'remark'='Acknowledged by Fixture Reviewer' FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'),'migrated record saves matched field reviewer automatically');
DO $$ DECLARE f text; v timestamptz; BEGIN
 FOREACH f IN ARRAY existing_vendor_review_fields() LOOP
  IF f='pan' THEN CONTINUE; END IF;
  SELECT updated_at INTO v FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  PERFORM acknowledge_existing_vendor_field('cccccccc-cccc-4ccc-8ccc-cccccccccccc',f,'Reviewed missing field',v);
 END LOOP;
END $$;
SELECT acknowledge_existing_vendor(id,'All vendor data reviewed',updated_at) FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
SELECT test_assert((SELECT acknowledged_at IS NOT NULL AND acknowledgement_remark='All vendor data reviewed' AND status='reconciliation_pending' AND dms_synced_at IS NULL FROM existing_vendor_revalidations WHERE id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'),'migrated record saves overall acknowledgement without implying DMS completion');
RESET ROLE;
SELECT 'Clarification retirement and acknowledgement save checks passed' AS result;
