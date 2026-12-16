ALTER TABLE public.existing_vendor_revalidations
  ADD COLUMN reference_number text,
  ADD COLUMN submit_ref_locked_at timestamptz;

DO $$
DECLARE
  v_record record;
  v_date date;
  v_seq integer;
BEGIN
  FOR v_record IN
    SELECT id, submitted_at
    FROM public.existing_vendor_revalidations
    WHERE submitted_at IS NOT NULL AND reference_number IS NULL
    ORDER BY submitted_at, id
  LOOP
    v_date := (v_record.submitted_at AT TIME ZONE 'Asia/Kolkata')::date;
    INSERT INTO public.vendor_reference_counters AS c (date, last_seq, updated_at)
    VALUES (v_date, 1, now())
    ON CONFLICT (date) DO UPDATE
      SET last_seq = c.last_seq + 1,
          updated_at = now()
    RETURNING last_seq INTO v_seq;

    UPDATE public.existing_vendor_revalidations
    SET reference_number = to_char(v_date, 'YYYYMMDD') || lpad(v_seq::text, 3, '0'),
        submit_ref_locked_at = v_record.submitted_at
    WHERE id = v_record.id;
  END LOOP;
END;
$$;

ALTER TABLE public.existing_vendor_revalidations
  ADD CONSTRAINT existing_vendor_revalidations_reference_number_key UNIQUE (reference_number);

CREATE OR REPLACE FUNCTION public.assign_existing_vendor_reference_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_date date;
  v_seq integer;
BEGIN
  IF NEW.reference_number IS NOT NULL OR NEW.submit_ref_locked_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.submitted_at IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.submitted_at IS NOT NULL AND OLD.reference_number IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_date := (NEW.submitted_at AT TIME ZONE 'Asia/Kolkata')::date;

  INSERT INTO public.vendor_reference_counters AS c (date, last_seq, updated_at)
  VALUES (v_date, 1, now())
  ON CONFLICT (date) DO UPDATE
    SET last_seq = c.last_seq + 1,
        updated_at = now()
  RETURNING last_seq INTO v_seq;

  NEW.reference_number := to_char(v_date, 'YYYYMMDD') || lpad(v_seq::text, 3, '0');
  NEW.submit_ref_locked_at := NEW.submitted_at;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER existing_vendor_assign_reference_number
BEFORE INSERT OR UPDATE OF submitted_at, status ON public.existing_vendor_revalidations
FOR EACH ROW EXECUTE FUNCTION public.assign_existing_vendor_reference_number();