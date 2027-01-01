LOCK TABLE public.existing_vendor_revalidations IN SHARE ROW EXCLUSIVE MODE;
CREATE OR REPLACE FUNCTION public.assign_existing_vendor_reference_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n bigint; t text;
BEGIN
 IF TG_OP='UPDATE' AND OLD.reference_number IS NOT NULL THEN
  NEW.reference_number:=OLD.reference_number;
  NEW.submit_ref_locked_at:=OLD.submit_ref_locked_at;
  NEW.existing_vendor_ref_number:=CASE WHEN OLD.submitted_at IS NOT NULL OR NEW.submitted_at IS NOT NULL THEN OLD.reference_number ELSE NULL END;
  RETURN NEW;
 END IF;
 NEW.existing_vendor_ref_number:=NULL;
 IF NEW.reference_number IS NOT NULL OR NEW.submit_ref_locked_at IS NOT NULL OR NEW.submitted_at IS NULL THEN
  IF NEW.submitted_at IS NOT NULL THEN NEW.existing_vendor_ref_number:=NEW.reference_number; END IF;
  RETURN NEW;
 END IF;
 n:=nextval('public.existing_vendor_reference_seq'); t:=n::text;
 NEW.reference_number:='E'||to_char(NEW.submitted_at AT TIME ZONE 'Asia/Kolkata','YYYY')||lpad(t,greatest(5,length(t)),'0');
 NEW.existing_vendor_ref_number:=NEW.reference_number;
 NEW.submit_ref_locked_at:=NEW.submitted_at;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_existing_vendor_reference_number() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assign_existing_vendor_reference_number() TO service_role;
ALTER TABLE public.existing_vendor_revalidations DISABLE TRIGGER existing_vendor_assign_reference_number;
ALTER TABLE public.existing_vendor_revalidations DISABLE TRIGGER update_existing_vendor_revalidations_updated_at;
UPDATE public.existing_vendor_revalidations SET reference_number='E'||to_char(submitted_at AT TIME ZONE 'Asia/Kolkata','YYYY')||substring(reference_number FROM 2),existing_vendor_ref_number='E'||to_char(submitted_at AT TIME ZONE 'Asia/Kolkata','YYYY')||substring(reference_number FROM 2) WHERE reference_number ~ '^E[0-9]{5}$' AND submitted_at IS NOT NULL;
ALTER TABLE public.existing_vendor_revalidations ENABLE TRIGGER existing_vendor_assign_reference_number;
ALTER TABLE public.existing_vendor_revalidations ENABLE TRIGGER update_existing_vendor_revalidations_updated_at;
DO $$ DECLARE issued bigint; current_value bigint; called boolean; BEGIN
 SELECT coalesce(max(CASE WHEN reference_number ~ '^E[0-9]{4}[0-9]{5,}$' THEN substring(reference_number FROM 6)::bigint WHEN reference_number ~ '^E[0-9]{5}$' THEN substring(reference_number FROM 2)::bigint END),0) INTO issued FROM public.existing_vendor_revalidations;
 SELECT last_value,is_called INTO current_value,called FROM public.existing_vendor_reference_seq;
 IF issued>current_value OR (issued=current_value AND NOT called AND issued>0) THEN PERFORM setval('public.existing_vendor_reference_seq',issued,true); END IF;
END $$;
COMMENT ON COLUMN public.existing_vendor_revalidations.existing_vendor_ref_number IS 'First submission reference: E plus India-local submission year plus a portal-wide continuous sequence; older numeric references retained. Not SAP idnum.';