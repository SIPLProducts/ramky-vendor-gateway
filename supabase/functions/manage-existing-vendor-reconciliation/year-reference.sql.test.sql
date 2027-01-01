-- Isolated PostgreSQL fixture only.
-- Provide a known short reference and historical submission year without consuming another sequence value.
ALTER TABLE existing_vendor_revalidations DISABLE TRIGGER existing_vendor_assign_reference_number;
INSERT INTO existing_vendor_revalidations(id,reference_number,existing_vendor_ref_number,submitted_at,status,current_sap_snapshot,dms_synced_at)
VALUES('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','E00003','E00003','2026-12-30 12:00Z','completed','{"sap_reference_number":"20260717002"}',now());
ALTER TABLE existing_vendor_revalidations ENABLE TRIGGER existing_vendor_assign_reference_number;
CREATE TEMP TABLE before_year AS SELECT * FROM existing_vendor_revalidations;
BEGIN;
\ir ../../../drizzle/migrations/0021_existing_vendor_year_references.sql
COMMIT;
SELECT test_assert((SELECT reference_number='E202600003' AND existing_vendor_ref_number='E202600003' FROM existing_vendor_revalidations WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),'2026 short reference converted');
SELECT test_assert((SELECT reference_number='20261216001' FROM existing_vendor_revalidations WHERE id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),'numeric legacy untouched');
SELECT test_assert((SELECT bool_and(r.updated_at=b.updated_at AND r.status=b.status AND r.current_sap_snapshot=b.current_sap_snapshot AND r.field_acknowledgements=b.field_acknowledgements AND r.dms_synced_at IS NOT DISTINCT FROM b.dms_synced_at) FROM existing_vendor_revalidations r JOIN before_year b USING(id)),'conversion preserves review and completion evidence');
SELECT setval('existing_vendor_reference_seq',4,false);
DO $$ DECLARE a uuid; b uuid; c uuid; ref text; BEGIN
 INSERT INTO existing_vendor_revalidations DEFAULT VALUES RETURNING id INTO a;
 PERFORM test_assert((SELECT reference_number IS NULL FROM existing_vendor_revalidations WHERE id=a),'draft no reference');
 UPDATE existing_vendor_revalidations SET submitted_at='2026-12-31 18:29Z' WHERE id=a RETURNING reference_number INTO ref;
 PERFORM test_assert(ref='E202600004','2026 India-local year');
 INSERT INTO existing_vendor_revalidations(submitted_at) VALUES('2026-12-31 18:30Z') RETURNING id,reference_number INTO b,ref;
 PERFORM test_assert(ref='E202700005','year changes without sequence reset');
 UPDATE existing_vendor_revalidations SET submitted_at='2028-01-01',reference_number='REPLACE',existing_vendor_ref_number='REPLACE' WHERE id=b;
 PERFORM test_assert((SELECT reference_number='E202700005' AND existing_vendor_ref_number='E202700005' FROM existing_vendor_revalidations WHERE id=b),'resubmission freezes both');
 PERFORM setval('existing_vendor_reference_seq',100000,false);
 INSERT INTO existing_vendor_revalidations(submitted_at) VALUES('2027-01-01') RETURNING reference_number INTO ref;
 PERFORM test_assert(ref='E2027100000','sequence expands without truncation');
END $$;
CREATE TEMP TABLE before_repeat AS SELECT reference_number FROM existing_vendor_revalidations;
BEGIN;
\ir ../../../drizzle/migrations/0021_existing_vendor_year_references.sql
COMMIT;
SELECT test_assert((SELECT last_value=100000 AND is_called FROM existing_vendor_reference_seq),'repeat migration never resets sequence');
SELECT test_assert(NOT EXISTS(SELECT reference_number FROM before_repeat EXCEPT SELECT reference_number FROM existing_vendor_revalidations),'repeat conversion stable');
SELECT 'Year reference rules passed' AS result;
