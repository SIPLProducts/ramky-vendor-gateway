WITH moved AS (
 UPDATE public.existing_vendor_revalidations SET status='reconciliation_pending' WHERE status='clarification_pending' RETURNING id
)
INSERT INTO public.existing_vendor_revalidation_events(revalidation_id,action,from_status,to_status,comments,details)
SELECT id,'clarification_retired','clarification_pending','reconciliation_pending','Clarification flow retired; resume vendor data acknowledgement.',jsonb_build_object('reason','existing_vendor_clarification_retired') FROM moved;
CREATE OR REPLACE FUNCTION public.reject_existing_vendor_clarification() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status='clarification_pending' THEN RAISE EXCEPTION 'Clarification is no longer supported for Existing Vendors. Use the reconciliation review.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reject_existing_vendor_clarification BEFORE INSERT OR UPDATE OF status ON public.existing_vendor_revalidations FOR EACH ROW EXECUTE FUNCTION public.reject_existing_vendor_clarification();
COMMENT ON COLUMN public.existing_vendor_revalidations.clarification_fields IS 'DEPRECATED: retained for historical review data; Existing Vendor clarification flow is retired.';
COMMENT ON COLUMN public.existing_vendor_revalidations.clarification_comments IS 'DEPRECATED: retained for historical review remarks; Existing Vendor clarification flow is retired.';
CREATE OR REPLACE FUNCTION public.can_edit_existing_vendor_documents(_user_id uuid,_revalidation_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.existing_vendor_revalidations r JOIN public.vendor_invitations i ON i.id=r.invitation_id
 WHERE r.id=_revalidation_id AND r.status IN ('invited','draft')
 AND ((NOT i.created_on_behalf AND r.vendor_user_id=_user_id) OR
 (i.created_on_behalf AND i.onboarding_type='existing_vendor' AND i.created_by=_user_id AND r.buyer_user_id=_user_id
 AND i.expires_at > now() AND public.can_access_screen(_user_id,'vendor_invitations_existing',r.tenant_id)
 AND (public.user_belongs_to_tenant(_user_id,r.tenant_id) OR public.is_admin_like(_user_id))))
 );
$$;