/** Bound UUID lists independently of proxy limits, without dropping visibility filters. */
export const QUERY_ID_BATCH_SIZE = 40;
export type QueryResult<T> = { data: T[] | null; error: { message: string } | null };
export function idBatches(ids: string[]): string[][] {
  const unique = [...new Set(ids)];
  return Array.from({ length: Math.ceil(unique.length / QUERY_ID_BATCH_SIZE) }, (_, i) => unique.slice(i * QUERY_ID_BATCH_SIZE, (i + 1) * QUERY_ID_BATCH_SIZE));
}
export async function readPages<T>(read: (from: number, to: number) => PromiseLike<QueryResult<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await read(from, from + 499);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return rows;
  }
}
export async function readInBatches<T>(ids: string[], read: (batch: string[], from: number, to: number) => PromiseLike<QueryResult<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (const batch of idBatches(ids)) rows.push(...await readPages((from, to) => read(batch, from, to)));
  return rows;
}
export async function readFilteredRows<T extends { id: string }>(
  vendorIds: string[] | null, tenantIds: string[] | null,
  read: (vendors: string[] | null, tenants: string[] | null, from: number, to: number) => PromiseLike<QueryResult<T>>,
): Promise<T[]> {
  const rows = new Map<string, T>();
  for (const vendors of vendorIds === null ? [null] : idBatches(vendorIds)) {
    for (const tenants of tenantIds === null ? [null] : idBatches(tenantIds)) {
      for (const row of await readPages((from, to) => read(vendors, tenants, from, to))) rows.set(row.id, row);
    }
  }
  return [...rows.values()];
}
