import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import VendorRegistration from '@/pages/VendorRegistration';
import { ApiLoader } from '@/components/common/ApiLoader';
import { Button } from '@/components/ui/button';
import ramkyLogo from '@/assets/ramky-logo-transparent.png';
import {
  type RevalidationResponse,
  claimRevalidationInvitation,
  manageRevalidation,
} from '@/components/existing-vendor/revalidationApi';

export default function ExistingVendorRevalidation() {
  const [params] = useSearchParams();
  const onBehalfOf = params.get('onBehalfOf') ?? '';
  const token = onBehalfOf ? `onBehalfOf:${onBehalfOf}` : params.get('token') ?? '';
  const [record, setRecord] = useState<RevalidationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setRecord(null);

    void (async () => {
      try {
        if (!token) throw new Error('Please use the secure invitation link in your email.');
        if (!onBehalfOf) await claimRevalidationInvitation(token);
        if (cancelled) return;
        const response = await manageRevalidation(token, 'get') as RevalidationResponse;
        if (!response?.revalidation?.id) throw new Error('The revalidation record could not be loaded.');
        if (!cancelled) setRecord(response);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to open your invitation.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [token, onBehalfOf, retry]);

  if (record) {
    return (
      <VendorRegistration
        registrationMode="existing"
        existingRevalidation={record}
        existingAccessToken={token}
        onExistingRevalidationChange={setRecord}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <span className="font-semibold">Vyapaar Portal</span>
          <img src={ramkyLogo} alt="Ramky" className="h-10 w-auto object-contain" />
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Existing Vendor Registration</h1>
          <p className="mt-2 text-sm text-muted-foreground">Open your secure invitation and continue the vendor registration form.</p>
        </div>
        {error && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
            <Button variant="outline" className="ml-3" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
          </div>
        )}
        {loading && <ApiLoader label="Opening Your Secure Registration…" hint="Please wait while we verify your invitation." />}
      </main>
    </div>
  );
}
