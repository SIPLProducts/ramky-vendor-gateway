/** Read to an empty page: a project API cap may be lower than the requested page size. */
export async function readApprovalPages<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + 499);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
export function classifyExistingApproval(record: any, assigned: any, progress: any[]): { queue: 'pending' | 'waiting'; waiting_for: string | null } | null {
  if (record.approval_mode !== 'standard_approval' || record.status !== 'in_approval' || assigned?.status !== 'pending') return null;
  const previous = progress.filter(p => p.revalidation_id === record.id && p.level_number < assigned.level_number && !['approved', 'skipped'].includes(p.status)).sort((a,b) => a.level_number - b.level_number);
  if (previous.some(p => p.status === 'rejected')) return null;
  if (previous.length) return { queue: 'waiting', waiting_for: previous[0].stage };
  if (record.current_stage !== assigned.stage) return null;
  return { queue: 'pending', waiting_for: null };
}
