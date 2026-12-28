DO $$
DECLARE existing record;
BEGIN
 SELECT policyname,qual INTO existing FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles=ARRAY['authenticated']::name[] ORDER BY policyname LIMIT 1;
 IF FOUND THEN
 EXECUTE format('ALTER POLICY %I ON storage.objects USING ((%s) OR (bucket_id = ''vendor-documents'' AND EXISTS (SELECT 1 FROM public.vendor_documents d WHERE d.file_path=storage.objects.name AND public.dashboard_can_read_vendor((select auth.uid()),d.vendor_id))))',existing.policyname,existing.qual);
 ELSE
 CREATE POLICY "Dashboard readers preview scoped files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='vendor-documents' AND EXISTS (SELECT 1 FROM public.vendor_documents d WHERE d.file_path=storage.objects.name AND public.dashboard_can_read_vendor((select auth.uid()),d.vendor_id)));
 END IF;
END $$;