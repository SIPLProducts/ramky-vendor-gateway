/** SAP-facing name only: never change the storage key used for retrieval/receipts. */
export function dmsFileName(fileName?: string | null, storagePath = ''): string {
  const basename = (value: string) => value.replace(/\\/g, '/').split('/').pop() || '';
  const value = basename((fileName || '').trim()) || basename(storagePath);
  const clean = value.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[-_]/i, '').replace(/[\x00-\x1f\x7f]/g, '').trim();
  if (!clean || clean === '.' || clean === '..') throw new Error('The selected document has no valid filename. No documents were sent.');
  return clean;
}