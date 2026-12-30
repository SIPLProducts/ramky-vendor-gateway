-- Isolated PostgreSQL only; run through test-review-db.sh, never against live records.
SELECT test_assert((SELECT existing_vendor_ref_number='20261216001' FROM existing_vendor_revalidations WHERE id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),'legacy reference copied without renumbering');
SELECT test_assert((SELECT existing_vendor_ref_number='E00001' FROM existing_vendor_revalidations WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'first submission stores E00001 in both columns');
DO $$ DECLARE draft_id uuid; previous_reference text; lock_time timestamptz; BEGIN
 INSERT INTO existing_vendor_revalidations DEFAULT VALUES RETURNING id INTO draft_id;
 PERFORM test_assert((SELECT reference_number IS NULL AND existing_vendor_ref_number IS NULL FROM existing_vendor_revalidations WHERE id=draft_id),'draft stays unnumbered');
 UPDATE existing_vendor_revalidations SET existing_vendor_ref_number='CALLER-INVENTED' WHERE id=draft_id;
 PERFORM test_assert((SELECT existing_vendor_ref_number IS NULL FROM existing_vendor_revalidations WHERE id=draft_id),'draft cannot inject reference copy');
 UPDATE existing_vendor_revalidations SET submitted_at=now(),status='reconciliation_pending' WHERE id=draft_id RETURNING reference_number,submit_ref_locked_at INTO previous_reference,lock_time;
 PERFORM test_assert((SELECT existing_vendor_ref_number=previous_reference AND previous_reference ~ '^E[0-9]+$' FROM existing_vendor_revalidations WHERE id=draft_id),'submission assigns one saved reference');
 UPDATE existing_vendor_revalidations SET submitted_at=now()+interval '1 day',reference_number='REPLACE',existing_vendor_ref_number='REPLACE',submit_ref_locked_at=now()+interval '1 day' WHERE id=draft_id;
 PERFORM test_assert((SELECT reference_number=previous_reference AND existing_vendor_ref_number=previous_reference AND submit_ref_locked_at=lock_time FROM existing_vendor_revalidations WHERE id=draft_id),'resubmission freezes both references and original lock');
 UPDATE existing_vendor_revalidations SET status='completed',dms_synced_at=now(),existing_vendor_ref_number='REPLACE' WHERE id=draft_id;
 PERFORM test_assert((SELECT reference_number=previous_reference AND existing_vendor_ref_number=previous_reference FROM existing_vendor_revalidations WHERE id=draft_id),'review and DMS cannot replace issued references');
END $$;
SELECT 'Reference copy rules passed' AS result;
