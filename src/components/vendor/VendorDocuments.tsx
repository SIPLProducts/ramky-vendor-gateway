import { useExistingVendorVisibility } from '@/hooks/useExistingVendorVisibility';
import { ExistingVendorVisibilityBoundary } from '@/components/existing-vendor/ExistingVendorVisibilityBoundary';
import { useState, useEffect } from 'react';
import { formatDate } from '@/lib/dateFormat';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  FileText, 
  Download, 
  Eye, 
  FileImage, 
  File,
  ExternalLink,
  FolderOpen,
  Loader2,
} from 'lucide-react';
import { downloadDocument as downloadExistingDocument } from '@/components/existing-vendor/revalidationApi';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PdfPreview } from '@/components/vendor/PdfPreview';
import { ImagePreview } from '@/components/vendor/ImagePreview';

export interface VendorDocument {
  id: string;
  vendor_id?: string;
  revalidation_id?: string;
  document_type: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_at: string;
  is_current?: boolean;
}

interface VendorDocumentsProps {
  vendorId?: string | null;
  hideDownload?: boolean;
  /** Explicit Process B adapter; undefined retains the original New Vendor query. */
  existingDocuments?: VendorDocument[];
}

const documentTypeLabels: Record<string, string> = {
  gst_certificate: 'GST Certificate',
  gst_self_declaration: 'GST Self-Declaration',
  pan_card: 'PAN Card',
  msme_certificate: 'MSME Certificate',
  cancelled_cheque: 'Cancelled Cheque (Primary Bank)',
  cancelled_cheque_2: 'Cancelled Cheque (Secondary Bank)',
  iec_certificate: 'IEC Certificate',
  swift_iban_proof: 'SWIFT/IBAN Proof',
  dealership_certificate: 'Dealership Certificate',
  financial_docs: 'Financial Documents',
  incorporation_certificate: 'Incorporation Certificate',
  registration_copy: 'Registration Copy',
  swift_iban_details: 'SWIFT/IBAN Details',
  pan: 'PAN Document',
  gst: 'GST Document',
  msme: 'MSME/Udyam Document',
  msme_self_declaration: 'MSME/Udyam Self-Declaration',
  bank: 'Bank Document',
  other: 'Other Document',
};

function formatFileSize(bytes: number | null): string {
  if (!bytes) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string | null) {
  if (!mimeType) return <File className="h-5 w-5" />;
  if (mimeType.startsWith('image/')) return <FileImage className="h-5 w-5" />;
  return <FileText className="h-5 w-5" />;
}

export function VendorDocuments(props: VendorDocumentsProps) {
  const { visible: EXISTING_VENDOR_ENABLED } = useExistingVendorVisibility();
  if (!EXISTING_VENDOR_ENABLED && props.existingDocuments !== undefined) return <ExistingVendorVisibilityBoundary><VendorDocumentsContent {...props} /></ExistingVendorVisibilityBoundary>;
  return <VendorDocumentsContent {...props} />;
}

function VendorDocumentsContent({ vendorId, hideDownload = false, existingDocuments }: VendorDocumentsProps) {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<VendorDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VendorDocument | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const existingMode = existingDocuments !== undefined;
  const bucket = existingMode ? 'existing-vendor-documents' : 'vendor-documents';


  useEffect(() => {
    void fetchDocuments();
  }, [vendorId, existingDocuments]);

  useEffect(() => () => {
    if (previewUrl?.startsWith('blob:')) {
      try { URL.revokeObjectURL(previewUrl); } catch { /* already revoked */ }
    }
  }, [previewUrl]);

  const fetchDocuments = async () => {
    if (existingMode) {
      setDocuments(existingDocuments ?? []);
      setIsLoading(false);
      return;
    }
    if (!vendorId) {
      setDocuments([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('vendor_documents')
        .select('*')
        .eq('vendor_id', vendorId)
        .order('uploaded_at', { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getSignedUrl = async (filePath: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(filePath, existingMode ? 60 : 3600);
      if (error) throw error;
      return data?.signedUrl ?? null;
    } catch (error) {
      console.error('Error getting signed URL:', error);
      return null;
    }
  };

  const downloadBlob = async (filePath: string): Promise<Blob | null> => {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(filePath);
      if (error) throw error;
      return data ?? null;
    } catch (error) {
      console.error('Error downloading file:', error);
      return null;
    }
  };

  const handlePreview = async (doc: VendorDocument) => {
    if (busyAction) return;
    setBusyAction(`preview:${doc.id}`);
    try {
      // Prefer a same-origin blob: URL so Microsoft Edge / SmartScreen doesn't
      // block the embedded PDF iframe from a foreign Storage origin.
      const blob = await downloadBlob(doc.file_path);
      if (blob) {
        setPreviewBlob(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        setPreviewDoc(doc);
        return;
      }
      const url = await getSignedUrl(doc.file_path);
      if (url) {
        setPreviewBlob(null);
        setPreviewUrl(url);
        setPreviewDoc(doc);
        return;
      }
      toast({
        title: 'Preview unavailable',
        description: `Storage object not found: ${doc.file_path}`,
        variant: 'destructive',
      });
    } finally {
      setBusyAction(null);
    }
  };



  const triggerBrowserDownload = (href: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownload = async (doc: VendorDocument) => {
    if (busyAction) return;
    setBusyAction(`download:${doc.id}`);
    try {
      if (existingMode) {
        await downloadExistingDocument(doc);
        return;
      }
      const url = await getSignedUrl(doc.file_path);
      if (url) {
        triggerBrowserDownload(url, doc.file_name);
        return;
      }
      const blob = await downloadBlob(doc.file_path);
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        triggerBrowserDownload(objectUrl, doc.file_name);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
        return;
      }
      toast({
        title: 'Download failed',
        description: `Storage object not found: ${doc.file_path}`,
        variant: 'destructive',
      });
    } catch (error) {
      toast({
        title: 'Download failed',
        description: error instanceof Error ? error.message : 'Unable to download this document. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="h-4 w-4" />
            Uploaded Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 border rounded-md">
                <Skeleton className="h-10 w-10 rounded" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (documents.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="h-4 w-4" />
            Uploaded Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <FolderOpen className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>No documents uploaded yet</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="h-4 w-4" />
            Uploaded Documents ({documents.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between p-3 border rounded-md hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-primary">
                    {getFileIcon(doc.mime_type)}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{doc.file_name}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="text-xs">
                        {documentTypeLabels[doc.document_type] || doc.document_type}
                      </Badge>
                      {doc.is_current === false && <Badge variant="outline" className="text-xs">Previous</Badge>}
                      <span>{formatFileSize(doc.file_size)}</span>
                      <span>•</span>
                      <span>{formatDate(doc.uploaded_at)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handlePreview(doc)}
                    aria-label={`View ${doc.file_name}`}
                    title="View"
                  >
                    {busyAction === `preview:${doc.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  {!hideDownload && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => void handleDownload(doc)}
                      aria-label={`Download ${doc.file_name}`}
                      title="Download"
                    >
                      {busyAction === `download:${doc.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Document Preview Dialog */}
      <Dialog open={!!previewUrl} onOpenChange={(open) => {
        if (open) return;
        setPreviewUrl(null);
        setPreviewBlob(null);
        setPreviewDoc(null);
      }}>

        {previewDoc && previewUrl ? (
          <DialogContent className="max-w-4xl max-h-[90vh] min-w-0">
            <DialogHeader>
              <DialogTitle className="flex min-w-0 items-center gap-2 pr-6">
                {getFileIcon(previewDoc.mime_type)}
                <span className="min-w-0 break-all">{previewDoc.file_name}</span>
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-hidden">
              {previewDoc.mime_type?.startsWith('image/') ? (
                <ImagePreview src={previewUrl} alt={previewDoc.file_name} />
              ) : previewDoc.mime_type === 'application/pdf' ? (
                <PdfPreview blob={previewBlob} url={previewUrl} />
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">
                    Preview not available for this file type
                  </p>
                  <Button onClick={() => window.open(previewUrl, '_blank')}>
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open in New Tab
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        ) : null}

      </Dialog>

    </>
  );
}
