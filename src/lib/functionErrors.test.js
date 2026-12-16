import { describe, expect, test } from 'bun:test';
import { functionErrorMessage } from './functionErrors';

describe('functionErrorMessage', () => {
  test('shows the JSON error returned by the function instead of the generic HTTP message', async () => {
    const error = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      context: new Response(JSON.stringify({ error: 'SAP middleware URL is not configured.' }), { status: 400 }),
    });
    expect(await functionErrorMessage(error)).toBe('SAP middleware URL is not configured.');
  });

  test('uses a returned error payload even when the SDK did not throw', async () => {
    expect(await functionErrorMessage(null, { error: 'SAP returned no vendor record.' })).toBe('SAP returned no vendor record.');
  });

  test('retains an ordinary error message and supports a safe fallback', async () => {
    expect(await functionErrorMessage(new Error('Enter the SAP Vendor Code.'))).toBe('Enter the SAP Vendor Code.');
    expect(await functionErrorMessage(null, null, 'Lookup failed.')).toBe('Lookup failed.');
  });
});
