ALTER TABLE public.existing_vendor_revalidations
  ADD COLUMN existing_vendor_code text,
  ADD COLUMN existing_vendor_name text;

UPDATE public.existing_vendor_revalidations
SET existing_vendor_code = sap_vendor_code,
    existing_vendor_name = vendor_name;

ALTER TABLE public.existing_vendor_documents
  DROP CONSTRAINT existing_vendor_documents_document_type_check;

ALTER TABLE public.existing_vendor_documents
  ADD CONSTRAINT existing_vendor_documents_document_type_check
  CHECK (document_type IN (
    'pan','gst','msme','bank',
    'gst_certificate','gst_self_declaration','pan_card','msme_certificate',
    'msme_self_declaration','cancelled_cheque','cancelled_cheque_2',
    'financial_docs','dealership_certificate','registration_copy','swift_iban_details'
  ));