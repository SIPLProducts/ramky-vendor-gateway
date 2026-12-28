import { useExistingVendorVisibility } from '@/hooks/useExistingVendorVisibility';
import { ApiLoader } from "@/components/common/ApiLoader";
import { formatDateTime } from '@/lib/dateFormat';
import { useEffect, useState } from 'react';
import { paginateItems } from '@/lib/pagination';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuditLogs } from '@/hooks/useVendors';
import { Search, Activity, User, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExistingVendorAuditLogs } from '@/components/admin/ExistingVendorAuditLogs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export default function AuditLogs() {
  const { visible: EXISTING_VENDOR_ENABLED } = useExistingVendorVisibility();
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [selectedProcess, setProcessTab] = useState<'new' | 'existing'>('new');
  const processTab = EXISTING_VENDOR_ENABLED ? selectedProcess : 'new';
  useEffect(() => { if (!EXISTING_VENDOR_ENABLED) setProcessTab('new'); }, [EXISTING_VENDOR_ENABLED]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data: logs, isLoading } = useAuditLogs();

  // Hide noisy legacy per-checkbox permission events; the bulk save event is shown instead.
  const HIDDEN_ACTIONS = new Set(['custom_role_screen_permission_changed']);

  const filteredLogs = logs?.filter((log) => {
    if (HIDDEN_ACTIONS.has(log.action)) return false;

    const matchesSearch = 
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(log.details || {}).toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || log.action.includes(actionFilter);
    
    return matchesSearch && matchesAction;
  }) || [];

  // Pagination
  const totalItems = filteredLogs.length;
  const { totalPages, currentPage: safePage, items: paginatedLogs } = paginateItems(filteredLogs, pageSize, currentPage);
  useEffect(() => {
    if (safePage !== currentPage) setCurrentPage(safePage);
  }, [safePage, currentPage]);

  // Reset to page 1 when filters change
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleFilterChange = (value: string) => {
    setActionFilter(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const getActionBadge = (action: string) => {
    if (action === 'user_inactivated_reassigned') {
      return <Badge className="bg-amber-500/10 text-amber-700">User Reassigned</Badge>;
    }
    if (action.includes('approve')) {
      return <Badge className="bg-success/10 text-success">Approved</Badge>;
    }
    if (action.includes('reject')) {
      return <Badge variant="destructive">Rejected</Badge>;
    }
    if (action.includes('submit')) {
      return <Badge className="bg-primary/10 text-primary">Submitted</Badge>;
    }
    if (action.includes('clarify')) {
      return <Badge className="bg-warning/10 text-warning">Clarification</Badge>;
    }
    if (action.includes('validation')) {
      return <Badge className="bg-blue-500/10 text-blue-600">Validation</Badge>;
    }
    if (action.includes('draft')) {
      return <Badge variant="secondary">Draft</Badge>;
    }
    return <Badge variant="secondary">{action}</Badge>;
  };

  const formatAction = (action: string) => {
    return action
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Audit Logs</h1>
          <p className="text-muted-foreground">{EXISTING_VENDOR_ENABLED ? 'Complete history of new-vendor and existing-vendor activities' : 'Complete history of new-vendor activities'}</p>
          {EXISTING_VENDOR_ENABLED && <Tabs value={processTab} onValueChange={(value) => setProcessTab(value as 'new' | 'existing')} className="mt-4"><TabsList><TabsTrigger value="new">New Vendor</TabsTrigger><TabsTrigger value="existing">Existing Vendor</TabsTrigger></TabsList></Tabs>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={actionFilter} onValueChange={handleFilterChange}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="submit">Submissions</SelectItem>
              <SelectItem value="approve">Approvals</SelectItem>
              <SelectItem value="reject">Rejections</SelectItem>
              <SelectItem value="validation">Validations</SelectItem>
              <SelectItem value="draft">Drafts</SelectItem>
              <SelectItem value="finance">Finance</SelectItem>
              <SelectItem value="purchase">Purchase</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {processTab === 'new' ? (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Activity Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <ApiLoader label="Loading Audit Logs…" />
          ) : false ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-start gap-4 p-4 border rounded-lg">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 text-center">
              <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold">No logs found</h3>
              <p className="text-muted-foreground">Activity will appear here as vendors are processed.</p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {paginatedLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-4 p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-foreground">
                          {log.user_id ? 'User' : 'System'}
                        </span>
                        {getActionBadge(log.action)}
                      </div>
                      <p className="text-sm text-foreground">{formatAction(log.action)}</p>
                      {log.details && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {typeof log.details === 'object' && 'comments' in (log.details as Record<string, unknown>)
                            ? String((log.details as Record<string, unknown>).comments)
                            : typeof log.details === 'object' && ('legal_name' in (log.details as Record<string, unknown>) || 'trade_name' in (log.details as Record<string, unknown>))
                            ? `Vendor: ${(() => {
                                const d = log.details as Record<string, unknown>;
                                const PH = new Set(["-", "—", "n/a", "na", "none", "null", "undefined"]);
                                const cn = (x: unknown) => { if (x == null) return ""; const s = String(x).trim(); if (!s) return ""; return PH.has(s.toLowerCase()) ? "" : s; };
                                const gstin = cn(d.gstin); const trade = cn(d.trade_name); const legal = cn(d.legal_name); const ahn = cn(d.account_holder_name);
                                return (gstin ? (trade || legal || ahn) : (ahn || legal || trade)) || '';
                              })()}`
                            : JSON.stringify(log.details).slice(0, 100) + (JSON.stringify(log.details).length > 100 ? '...' : '')}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(log.created_at)}
                        {log.vendor_id && (
                          <span className="ml-2">Vendor ID: {log.vendor_id.slice(0, 8)}...</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <DataTablePagination
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={handlePageSizeChange}
              />
            </>
          )}
        </CardContent>
      </Card>
      ) : <ExistingVendorAuditLogs />}
    </div>
  );
}
