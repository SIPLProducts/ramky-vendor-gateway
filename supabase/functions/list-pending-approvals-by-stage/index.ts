import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { requireAuthenticatedUser, authErrorResponse } from '../_shared/auth.ts';
// Pin a release exporting /cors; older locally installed SDKs do not export it.
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors';
import { readInBatches, readPages } from '../_shared/batched-query.ts';
import { resolveApprovalBuyer, selectBuyerFlow } from '../_shared/approval-routing.ts';

const STAGE_TO_FLOW_COL: Record<string, string> = {
  SCM_MANAGER: 'scm_manager_user_id',
  SCM_HEAD: 'scm_head_user_id',
  FINANCE_1: 'finance_1_user_id',
  FINANCE_2: 'finance_2_user_id',
  CEO_OFFICE: 'ceo_office_user_id',
};

const STAGE_TO_SKIP_COL: Record<string, string | null> = {
  SCM_MANAGER: 'skip_scm_manager',
  SCM_HEAD: 'skip_scm_head',
  FINANCE_1: 'skip_finance_1',
  FINANCE_2: 'skip_finance_2',
  CEO_OFFICE: 'skip_ceo_office',
};

const STAGE_LABEL: Record<string, string> = {
  BUYER: 'Buyer Approval',
  SCM_MANAGER: 'SCM CO',
  SCM_HEAD: 'SCM Head',
  FINANCE_1: 'Finance 1',
  FINANCE_2: 'Finance 2',
  CEO_OFFICE: 'CEO Office',
};

// Unified vendor display-name precedence: Trade → Legal → PAN/Account Holder.
const NAME_PLACEHOLDERS = new Set(['-', '—', 'n/a', 'na', 'none', 'null', 'undefined']);
const cleanNm = (x: unknown): string => {
  if (x == null) return '';
  const s = String(x).trim();
  if (!s) return '';
  if (NAME_PLACEHOLDERS.has(s.toLowerCase())) return '';
  return s;
};
const pickVendorName = (v: any, fallback: string): string =>
  cleanNm(v?.trade_name) || cleanNm(v?.legal_name) || cleanNm(v?.account_holder_name) || fallback;


Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);

  try {
    const { stage } = await req.json();
    if (!['BUYER', 'SCM_MANAGER', 'SCM_HEAD', 'FINANCE_1', 'FINANCE_2', 'CEO_OFFICE'].includes(stage)) {
      return new Response(JSON.stringify({ error: 'Valid approval stage required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('Approval service is not configured.');
    const admin = createClient(url, key);
    // Every internal UUID query is bounded too: the gateway also sees these GETs.
    const load = (table: string, columns: string, column: string, ids: string[], configure = (q: any) => q): Promise<any[]> =>
      readInBatches(ids, (batch, from, to) => configure(admin.from(table).select(columns).in(column, batch))
        .order('id').range(from, to));

    // ─── BUYER STAGE ──────────────────────────────────────────────────
    if (stage === 'BUYER') {
      const buyerInvites = await readPages<any>((from, to) => admin
        .from('vendor_invitations').select('vendor_id').eq('created_by', auth.userId).order('id').range(from, to));
      const buyerVendorIds: string[] = [...new Set(buyerInvites.map((r: any) => r.vendor_id).filter(Boolean))];
      if (buyerVendorIds.length === 0) {
        return new Response(JSON.stringify({ items: [] }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const buyerProgress = await load('vendor_approval_progress',
        'id, vendor_id, level_number, status, stage, started_at, completed_at, rejection_comments, rejection_from_stage, rejection_at',
        'vendor_id', buyerVendorIds, q => q.eq('stage', 'BUYER').eq('status', 'pending'));
      const rejectedVendors = await load('vendors',
        'id, legal_name, trade_name, account_holder_name, gstin, submitted_at, is_msme_registered, vendor_type, status, last_rejection_comments, last_rejection_stage, last_rejected_at, reference_number, tenant_id, primary_email, registered_email',
        'id', buyerVendorIds, q => q.eq('status', 'returned_to_buyer'));
      const invsForBuyer = await load('vendor_invitations',
        'id, vendor_id, created_on_behalf, created_at, tenant_id, email', 'vendor_id', buyerVendorIds,
        q => q.order('created_at', { ascending: false }));
      const invByVendor = new Map<string, any>();
      (invsForBuyer ?? []).forEach((inv: any) => {
        if (!invByVendor.has(inv.vendor_id)) invByVendor.set(inv.vendor_id, inv);
      });

      const pendingVIds = (buyerProgress ?? []).map((p: any) => p.vendor_id);
      const vendors = await load('vendors',
        'id, legal_name, trade_name, account_holder_name, gstin, submitted_at, is_msme_registered, vendor_type, reference_number, tenant_id, primary_email, registered_email', 'id', pendingVIds);
      const vMap = new Map((vendors ?? []).map((v: any) => [v.id, v]));

      // Fetch tenant display info for any vendor/invitation tenant referenced.
      const buyerTenantIds = Array.from(new Set([
        ...(vendors ?? []).map((v: any) => v.tenant_id).filter(Boolean),
        ...(rejectedVendors ?? []).map((v: any) => v.tenant_id).filter(Boolean),
        ...(invsForBuyer ?? []).map((i: any) => i.tenant_id).filter(Boolean),
      ]));
      const buyerTenantRows = await load('tenants', 'id, name, code', 'id', buyerTenantIds);
      const btMap = new Map((buyerTenantRows ?? []).map((t: any) => [t.id, t]));
      const tenantLabel = (id: string | null | undefined) => {
        if (!id) return null;
        const t: any = btMap.get(id);
        if (!t) return null;
        return `${t.name}${t.code ? ` (${t.code})` : ''}`;
      };

      const pendingItems = (buyerProgress ?? []).map((p: any) => {
        const v: any = vMap.get(p.vendor_id);
        const isIntl = v?.vendor_type === 'international';
        const inv = invByVendor.get(p.vendor_id);
        const vTenantId = v?.tenant_id ?? null;
        const iTenantId = inv?.tenant_id ?? null;
        return {
          progressId: p.id,
          vendorId: p.vendor_id,
          referenceNumber: v?.reference_number ?? null,
          vendorName: pickVendorName(v, p.vendor_id.slice(0, 8)),
          submittedAt: v?.submitted_at ?? null,
          isMsme: isIntl ? false : !!v?.is_msme_registered,
          isInternational: isIntl,
          levelNumber: p.level_number,
          levelName: 'Buyer Approval',
          approvalMode: 'ANY',
          stage: 'BUYER',
          blockedByPrevious: false,
          kind: 'pending',
          startedAt: p.started_at,
          tenantId: vTenantId ?? iTenantId ?? null,
          vendorCompany: tenantLabel(vTenantId),
          invitationCompany: tenantLabel(iTenantId),
          companyMismatch: !!(vTenantId && iTenantId && vTenantId !== iTenantId),
          rejectionComments: p.rejection_comments ?? null,
          rejectionFromStage: p.rejection_from_stage ?? null,
          rejectionAt: p.rejection_at ?? null,
          isOnBehalf: !!inv?.created_on_behalf,
          invitationId: inv?.id ?? null,
          vendorEmail: (() => {
            const invEmail = (inv?.email && String(inv.email).trim()) || null;
            const primary = (v?.primary_email && String(v.primary_email).trim()) || null;
            const registered = (v?.registered_email && String(v.registered_email).trim()) || null;
            return inv?.created_on_behalf
              ? (registered || invEmail || primary || null)
              : (invEmail || primary || registered || null);
          })(),
        };
      });

      const rejectedItems = (rejectedVendors ?? []).map((v: any) => {
        const isIntl = v?.vendor_type === 'international';
        const inv = invByVendor.get(v.id);
        const vTenantId = v?.tenant_id ?? null;
        const iTenantId = inv?.tenant_id ?? null;
        return {
          progressId: null, vendorId: v.id,
          referenceNumber: v?.reference_number ?? null,
          vendorName: pickVendorName(v, v.id.slice(0, 8)),
          submittedAt: v?.submitted_at ?? null,
          isMsme: isIntl ? false : !!v?.is_msme_registered,
          isInternational: isIntl,
          levelNumber: 0, levelName: 'Rejected', approvalMode: 'ANY', stage: 'BUYER',
          blockedByPrevious: false, kind: 'rejected',
          tenantId: vTenantId ?? iTenantId ?? null,
          vendorCompany: tenantLabel(vTenantId),
          invitationCompany: tenantLabel(iTenantId),
          companyMismatch: !!(vTenantId && iTenantId && vTenantId !== iTenantId),
          rejectionComments: v?.last_rejection_comments ?? null,
          rejectionFromStage: v?.last_rejection_stage ?? null,
          rejectionAt: v?.last_rejected_at ?? null,
          isOnBehalf: !!inv?.created_on_behalf,
          invitationId: inv?.id ?? null,
          vendorEmail: (() => {
            const invEmail = (inv?.email && String(inv.email).trim()) || null;
            const primary = (v?.primary_email && String(v.primary_email).trim()) || null;
            const registered = (v?.registered_email && String(v.registered_email).trim()) || null;
            return inv?.created_on_behalf
              ? (registered || invEmail || primary || null)
              : (invEmail || primary || registered || null);
          })(),
        };
      });


      return new Response(JSON.stringify({ items: [...pendingItems, ...rejectedItems] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }


    // ─── DOWNSTREAM STAGES (via buyer_approval_flows) ─────────────────
    const userCol = STAGE_TO_FLOW_COL[stage];
    if (!userCol) {
      return new Response(JSON.stringify({ items: [] }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const skipCol = STAGE_TO_SKIP_COL[stage];

    // Only authenticated, configured and non-skipped buyer/company routes are eligible.
    const flows = await readPages<any>((from, to) => {
      let q = admin.from('buyer_approval_flows').select('*').eq(userCol, auth.userId);
      if (skipCol) q = q.eq(skipCol, false);
      return q.order('id').range(from, to);
    });
    const buyerIds: string[] = [...new Set(flows.map(f => f.buyer_user_id).filter(Boolean))];
    if (!buyerIds.length) return new Response(JSON.stringify({ items: [] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
    const inviteColumns = 'id, vendor_id, created_by, tenant_id, created_at, email, created_on_behalf';
    const routedInvites = await load('vendor_invitations', inviteColumns, 'created_by', buyerIds);
    const vendorColumns = 'id, user_id, invitation_id, legal_name, trade_name, account_holder_name, gstin, submitted_at, is_msme_registered, vendor_type, tenant_id, reference_number, primary_email, registered_email';
    const candidates = [
      ...await load('vendors', vendorColumns, 'id', routedInvites.map(i => i.vendor_id).filter(Boolean)),
      ...await load('vendors', vendorColumns, 'invitation_id', routedInvites.map(i => i.id)),
      ...await load('vendors', vendorColumns, 'user_id', buyerIds),
    ];
    const candidateMap = new Map(candidates.map(v => [v.id, v]));
    // Re-read all linked invitations, not just those of eligible buyers, to avoid
    // allowing a creator fallback to override a newer buyer assignment.
    const invites = [
      ...await load('vendor_invitations', inviteColumns, 'vendor_id', [...candidateMap.keys()]),
      ...await load('vendor_invitations', inviteColumns, 'id', candidates.map(v => v.invitation_id).filter(Boolean)),
    ].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const byInvitation = new Map(invites.map(i => [i.id, i]));
    const inviteByVendor = new Map<string, any>();
    for (const vendor of candidateMap.values()) {
      const invite = byInvitation.get(vendor.invitation_id) ?? invites.find(i => i.vendor_id === vendor.id);
      if (invite) inviteByVendor.set(vendor.id, invite);
    }
    // Choose each buyer's flow with the shared dashboard rule, then require this approver and no skip.
    const buyerFlows = await load('buyer_approval_flows', '*', 'buyer_user_id', buyerIds);
    const vendors = [...candidateMap.values()].filter(v => {
      const invite = inviteByVendor.get(v.id);
      const buyerId = resolveApprovalBuyer(v, invite);
      const flow: any = selectBuyerFlow(buyerFlows.filter(f => f.buyer_user_id === buyerId), v.tenant_id ?? invite?.tenant_id ?? null);
      return !!flow && flow[userCol] === auth.userId && !(skipCol && flow[skipCol]);
    });
    const vMap = new Map(vendors.map(v => [v.id, v]));
    const vendorIds = vendors.map(v => v.id);
    // Never fabricate or re-seed progress: only existing pending stages are actionable.
    const progress = await load('vendor_approval_progress',
      'id, vendor_id, level_number, status, stage, started_at, completed_at, rejection_comments, rejection_from_stage, rejection_at',
      'vendor_id', vendorIds, q => q.eq('stage', stage).eq('status', 'pending'));
    const progressVendorIds: string[] = [...new Set(progress.map(p => p.vendor_id))];
    const allProgress = await load('vendor_approval_progress', 'vendor_id, level_number, status', 'vendor_id', progressVendorIds);
    const allByVendor = new Map<string, { level_number: number; status: string }[]>();
    allProgress.forEach(p => {
      const chain = allByVendor.get(p.vendor_id) ?? [];
      chain.push({ level_number: p.level_number, status: p.status });
      allByVendor.set(p.vendor_id, chain);
    });
    const tenantIds: string[] = [...new Set([
      ...vendors.map(v => v.tenant_id), ...invites.map(i => i.tenant_id),
    ].filter(Boolean))];
    const tenantsRows = await load('tenants', 'id, name, code', 'id', tenantIds);
    const tMap = new Map(tenantsRows.map(t => [t.id, t]));
    const buyerProfiles = await load('profiles', 'id, full_name, email', 'id', buyerIds);
    const buyerMap = new Map(buyerProfiles.map(p => [p.id, p]));

    const items = progress.map((p: any) => {
      const v: any = vMap.get(p.vendor_id);
      const chain = allByVendor.get(p.vendor_id) ?? [];
      const blockedByPrevious = chain.some((r) => r.level_number < p.level_number && r.status !== 'approved');
      const isIntl = v?.vendor_type === 'international';
      const inv = inviteByVendor.get(p.vendor_id);
      const buyerId = resolveApprovalBuyer(v, inv);
      const buyer = buyerId ? buyerMap.get(buyerId) : null;
      const vendorTenant = v?.tenant_id ? tMap.get(v.tenant_id) : null;
      const inviteTenant = inv?.tenant_id ? tMap.get(inv.tenant_id) : null;
      return {
        progressId: p.id,
        vendorId: p.vendor_id,
        referenceNumber: v?.reference_number ?? null,
        vendorName: pickVendorName(v, p.vendor_id.slice(0, 8)),
        submittedAt: v?.submitted_at ?? null,
        isMsme: isIntl ? false : !!v?.is_msme_registered,
        isInternational: isIntl,
        levelNumber: p.level_number,
        levelName: STAGE_LABEL[stage] ?? stage,
        approvalMode: 'ANY',
        stage,
        blockedByPrevious,
        startedAt: p.started_at,
        tenantId: v?.tenant_id ?? inv?.tenant_id ?? null,
        vendorCompany: vendorTenant ? `${vendorTenant.name}${vendorTenant.code ? ` (${vendorTenant.code})` : ''}` : null,
        invitationCompany: inviteTenant ? `${inviteTenant.name}${inviteTenant.code ? ` (${inviteTenant.code})` : ''}` : null,
        companyMismatch: !!(vendorTenant && inviteTenant && v?.tenant_id !== inv?.tenant_id),
        buyerName: buyer?.full_name ?? null,
        buyerEmail: buyer?.email ?? null,
        mappedScmManagers: [],
        rejectionComments: p.rejection_comments ?? null,
        rejectionFromStage: p.rejection_from_stage ?? null,
        rejectionAt: p.rejection_at ?? null,
        vendorEmail: (() => {
          const invEmail = (inv?.email && String(inv.email).trim()) || null;
          const primary = (v?.primary_email && String(v.primary_email).trim()) || null;
          const registered = (v?.registered_email && String(v.registered_email).trim()) || null;
          return inv?.created_on_behalf
            ? (registered || invEmail || primary || null)
            : (invEmail || primary || registered || null);
        })(),
      };
    });

    return new Response(JSON.stringify({ items }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: `Could not load approvals: ${err.message}` }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
