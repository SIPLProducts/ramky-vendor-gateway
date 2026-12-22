/** Explicit process identity wins over legacy claim status. Unknown responses fail closed. */
export function invitationProcess(data: { onboarding_type?: string; status?: string } | null | undefined): 'new' | 'existing' {
  if (data?.onboarding_type === 'existing_vendor') return 'existing';
  if (data?.onboarding_type === 'new_vendor') return 'new';
  // Older self-hosted claim handlers omit process identity on successful verification.
  if (!data?.onboarding_type && data?.status === 'verified') return 'new';
  throw new Error('Unable to verify the invitation process.');
}