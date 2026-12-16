CREATE OR REPLACE FUNCTION public.can_edit_existing_vendor_documents(_user_id uuid, _revalidation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.existing_vendor_revalidations r JOIN public.vendor_invitations i ON i.id=r.invitation_id
 WHERE r.id=_revalidation_id AND r.status IN ('invited','draft','clarification_pending')
 AND ((NOT i.created_on_behalf AND r.vendor_user_id=_user_id) OR
 (i.created_on_behalf AND i.onboarding_type='existing_vendor' AND i.created_by=_user_id AND r.buyer_user_id=_user_id
 AND i.expires_at > now()
 AND public.can_access_screen(_user_id,'vendor_invitations_existing',r.tenant_id)
 AND (public.user_belongs_to_tenant(_user_id,r.tenant_id) OR public.is_admin_like(_user_id))))
 );
$$;
REVOKE EXECUTE ON FUNCTION public.can_edit_existing_vendor_documents(uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.can_edit_existing_vendor_documents(uuid,uuid) TO authenticated,service_role;