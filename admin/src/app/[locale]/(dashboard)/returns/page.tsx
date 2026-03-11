'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, RotateCcw, Eye } from 'lucide-react';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { formatMoney } from '@/lib/utils/format-money';
import { handleMutationResult } from '@/lib/utils/result';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import {
  ADMIN_RETURNS_QUERY,
  APPROVE_RETURN_MUTATION,
  REJECT_RETURN_MUTATION,
  RECEIVE_RETURN_MUTATION,
  START_INSPECTION_MUTATION,
  COMPLETE_INSPECTION_MUTATION,
  CANCEL_RETURN_MUTATION,
} from '@/operations/returns';
import { WAREHOUSES_QUERY } from '@/operations/inventory';

// ── Constants ──────────────────────────────────────────────────

const RETURN_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'ITEMS_SHIPPED',
  'ITEMS_RECEIVED',
  'INSPECTING',
  'REFUND_ISSUED',
  'CANCELLED',
] as const;

type ReturnStatus = (typeof RETURN_STATUSES)[number];

const TERMINAL_STATUSES: ReadonlyArray<string> = ['REJECTED', 'REFUND_ISSUED', 'CANCELLED'];

const ITEM_REASONS = [
  'DEFECTIVE',
  'WRONG_ITEM',
  'NOT_AS_DESCRIBED',
  'CHANGED_MIND',
  'SIZE_FIT',
  'DAMAGED_IN_TRANSIT',
  'OTHER',
] as const;

const ITEM_CONDITIONS = ['UNOPENED', 'LIKE_NEW', 'USED', 'DAMAGED', 'MISSING_PARTS'] as const;

type ItemCondition = (typeof ITEM_CONDITIONS)[number];

// ── Types ──────────────────────────────────────────────────────

interface ReturnItem {
  readonly id: string;
  readonly orderItemId: string;
  readonly quantity: number;
  readonly reason: string;
  readonly condition: string | null;
  readonly note: string | null;
}

interface ReturnShipment {
  readonly id: string;
  readonly carrier: string;
  readonly trackingNumber: string;
  readonly shippedAt: string | null;
  readonly receivedAt: string | null;
}

interface ReturnRow {
  readonly id: string;
  readonly orderId: string;
  readonly status: string;
  readonly reason: string;
  readonly adminNotes: string | null;
  readonly refundAmount: number | null;
  readonly currencyCode: string | null;
  readonly items: ReadonlyArray<ReturnItem>;
  readonly shipment: ReturnShipment | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface Warehouse {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly isActive: boolean;
}

interface ItemConditionEntry {
  readonly returnItemId: string;
  condition: ItemCondition;
}

interface RestockEntry {
  readonly returnItemId: string;
  enabled: boolean;
  warehouseId: string;
}

// ── Status Badge ───────────────────────────────────────────────

const STATUS_COLOR_MAP: Record<ReturnStatus, string> = {
  REQUESTED: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  APPROVED: 'bg-blue-100 text-blue-800 border-blue-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
  ITEMS_SHIPPED: 'bg-purple-100 text-purple-800 border-purple-200',
  ITEMS_RECEIVED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  INSPECTING: 'bg-orange-100 text-orange-800 border-orange-200',
  REFUND_ISSUED: 'bg-green-100 text-green-800 border-green-200',
  CANCELLED: 'bg-gray-100 text-gray-800 border-gray-200',
};

function ReturnStatusBadge({ status, label }: { readonly status: string; readonly label: string }) {
  const colorClass = STATUS_COLOR_MAP[status as ReturnStatus] ?? 'bg-gray-100 text-gray-800 border-gray-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${colorClass}`}>
      {label}
    </span>
  );
}

// ── Truncate ID ────────────────────────────────────────────────

function truncateId(id: string): string {
  if (id.length <= 8) return id;
  return `${id.slice(0, 4)}...${id.slice(-4)}`;
}

// ── Main Page ──────────────────────────────────────────────────

export default function ReturnsPage() {
  const t = useTranslations('returns');
  const tCommon = useTranslations('common');

  const [cursor, setCursor] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<ReturnStatus | 'ALL'>('ALL');
  const [selectedReturn, setSelectedReturn] = useState<ReturnRow | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Action dialogs
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [inspectionDialogOpen, setInspectionDialogOpen] = useState(false);

  // Form state
  const [adminNotes, setAdminNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  // Query
  const queryInput = useMemo(
    () => ({
      first: 20,
      ...(cursor ? { after: cursor } : {}),
      ...(filterStatus !== 'ALL' ? { status: filterStatus } : {}),
    }),
    [cursor, filterStatus],
  );

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: ADMIN_RETURNS_QUERY,
    variables: { input: queryInput },
  });

  const returns: ReadonlyArray<ReturnRow> = useMemo(
    () => data?.adminReturnRequests?.edges?.map((e: { node: ReturnRow }) => e.node) ?? [],
    [data],
  );

  const pageInfo = data?.adminReturnRequests?.pageInfo;
  const totalCount = data?.adminReturnRequests?.totalCount ?? 0;

  // Mutations
  const [{ fetching: approving }, executeApprove] = useMutation(APPROVE_RETURN_MUTATION);
  const [{ fetching: rejecting }, executeReject] = useMutation(REJECT_RETURN_MUTATION);
  const [{ fetching: receiving }, executeReceive] = useMutation(RECEIVE_RETURN_MUTATION);
  const [{ fetching: startingInspection }, executeStartInspection] = useMutation(START_INSPECTION_MUTATION);
  const [{ fetching: completingInspection }, executeCompleteInspection] = useMutation(COMPLETE_INSPECTION_MUTATION);
  const [{ fetching: cancelling }, executeCancelReturn] = useMutation(CANCEL_RETURN_MUTATION);

  const refreshData = useCallback(() => {
    reexecuteQuery({ requestPolicy: 'network-only' });
  }, [reexecuteQuery]);

  // ── Action handlers ────────────────────────────────────────

  function openDetail(row: ReturnRow) {
    setSelectedReturn(row);
    setSheetOpen(true);
  }

  function openApproveDialog(row: ReturnRow) {
    setSelectedReturn(row);
    setAdminNotes('');
    setApproveDialogOpen(true);
  }

  function openRejectDialog(row: ReturnRow) {
    setSelectedReturn(row);
    setAdminNotes('');
    setRejectDialogOpen(true);
  }

  function openCancelDialog(row: ReturnRow) {
    setSelectedReturn(row);
    setCancelReason('');
    setCancelDialogOpen(true);
  }

  function openInspectionDialog(row: ReturnRow) {
    setSelectedReturn(row);
    setInspectionDialogOpen(true);
  }

  async function handleApprove() {
    if (!selectedReturn) return;
    const result = await executeApprove({
      input: {
        returnRequestId: selectedReturn.id,
        ...(adminNotes.trim() ? { adminNotes: adminNotes.trim() } : {}),
      },
    });
    handleMutationResult(result.data?.approveReturn, {
      successType: 'ApproveReturnSuccess',
      successMessage: t('returnApproved'),
      onSuccess: () => {
        setApproveDialogOpen(false);
        setSheetOpen(false);
        refreshData();
      },
    });
  }

  async function handleReject() {
    if (!selectedReturn || !adminNotes.trim()) return;
    const result = await executeReject({
      input: {
        returnRequestId: selectedReturn.id,
        adminNotes: adminNotes.trim(),
      },
    });
    handleMutationResult(result.data?.rejectReturn, {
      successType: 'RejectReturnSuccess',
      successMessage: t('returnRejected'),
      onSuccess: () => {
        setRejectDialogOpen(false);
        setSheetOpen(false);
        refreshData();
      },
    });
  }

  async function handleReceive(row: ReturnRow) {
    const result = await executeReceive({ returnRequestId: row.id });
    handleMutationResult(result.data?.receiveReturn, {
      successType: 'ReceiveReturnSuccess',
      successMessage: t('returnReceived'),
      onSuccess: () => {
        setSheetOpen(false);
        refreshData();
      },
    });
  }

  async function handleStartInspection(row: ReturnRow) {
    const result = await executeStartInspection({ returnRequestId: row.id });
    handleMutationResult(result.data?.startReturnInspection, {
      successType: 'ReceiveReturnSuccess',
      successMessage: t('inspectionStarted'),
      onSuccess: () => {
        setSheetOpen(false);
        refreshData();
      },
    });
  }

  async function handleCancel() {
    if (!selectedReturn) return;
    const result = await executeCancelReturn({
      returnRequestId: selectedReturn.id,
      ...(cancelReason.trim() ? { reason: cancelReason.trim() } : {}),
    });
    handleMutationResult(result.data?.cancelReturn, {
      successType: 'CancelReturnSuccess',
      successMessage: t('returnCancelled'),
      onSuccess: () => {
        setCancelDialogOpen(false);
        setSheetOpen(false);
        refreshData();
      },
    });
  }

  // ── Status translation helper ──────────────────────────────

  function statusLabel(status: string): string {
    return t(`status_${status}` as Parameters<typeof t>[0]);
  }

  function reasonLabel(reason: string): string {
    return t(`reason_${reason}` as Parameters<typeof t>[0]);
  }

  // ── Table columns ──────────────────────────────────────────

  const columns: ColumnDef<ReturnRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'id',
        header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
        cell: ({ row }) => (
          <span className="font-mono text-xs" title={row.original.id}>
            {truncateId(row.original.id)}
          </span>
        ),
      },
      {
        accessorKey: 'orderId',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('orderId')} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs" title={row.original.orderId}>
            {truncateId(row.original.orderId)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={tCommon('status')} />
        ),
        cell: ({ row }) => (
          <ReturnStatusBadge
            status={row.original.status}
            label={statusLabel(row.original.status)}
          />
        ),
      },
      {
        accessorKey: 'reason',
        header: t('reason'),
        cell: ({ row }) => (
          <span className="max-w-[200px] truncate block" title={row.original.reason}>
            {row.original.reason}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={tCommon('created')} />
        ),
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openDetail(row.original)}>
                <Eye className="mr-2 h-4 w-4" />
                {t('details')}
              </DropdownMenuItem>
              {row.original.status === 'REQUESTED' && (
                <>
                  <DropdownMenuItem onClick={() => openApproveDialog(row.original)}>
                    {t('approve')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openRejectDialog(row.original)}>
                    {t('reject')}
                  </DropdownMenuItem>
                </>
              )}
              {row.original.status === 'ITEMS_SHIPPED' && (
                <DropdownMenuItem onClick={() => handleReceive(row.original)}>
                  {t('receive')}
                </DropdownMenuItem>
              )}
              {row.original.status === 'ITEMS_RECEIVED' && (
                <DropdownMenuItem onClick={() => handleStartInspection(row.original)}>
                  {t('startInspection')}
                </DropdownMenuItem>
              )}
              {row.original.status === 'INSPECTING' && (
                <DropdownMenuItem onClick={() => openInspectionDialog(row.original)}>
                  {t('completeInspection')}
                </DropdownMenuItem>
              )}
              {!TERMINAL_STATUSES.includes(row.original.status) && (
                <DropdownMenuItem onClick={() => openCancelDialog(row.original)}>
                  {t('cancel')}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon],
  );

  const { table } = useDataTable({ data: returns as ReturnRow[], columns });

  function handleStatusFilterChange(value: string) {
    setFilterStatus(value as ReturnStatus | 'ALL');
    setCursor(null);
  }

  // ── Render ─────────────────────────────────────────────────

  if (fetching) return <LoadingSkeleton />;

  if (returns.length === 0 && !cursor && filterStatus === 'ALL') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={RotateCcw}
          title={t('noReturns')}
          description={t('noReturnsDescription')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        {totalCount > 0 && (
          <span className="text-sm text-muted-foreground">
            {totalCount} {t('total')}
          </span>
        )}
      </div>

      <DataTable
        table={table}
        toolbar={
          <DataTableToolbar table={table}>
            <Select value={filterStatus} onValueChange={handleStatusFilterChange}>
              <SelectTrigger className="h-8 w-[180px]">
                <SelectValue placeholder={tCommon('status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{tCommon('all')}</SelectItem>
                {RETURN_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusLabel(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DataTableToolbar>
        }
      />

      {pageInfo && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!pageInfo.hasPreviousPage}
            onClick={() => setCursor(null)}
          >
            {tCommon('previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!pageInfo.hasNextPage}
            onClick={() => setCursor(pageInfo.endCursor)}
          >
            {tCommon('next')}
          </Button>
        </div>
      )}

      {/* Detail Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
          {selectedReturn && (
            <ReturnDetailPanel
              returnData={selectedReturn}
              t={t}
              tCommon={tCommon}
              onApprove={() => openApproveDialog(selectedReturn)}
              onReject={() => openRejectDialog(selectedReturn)}
              onReceive={() => handleReceive(selectedReturn)}
              onStartInspection={() => handleStartInspection(selectedReturn)}
              onCompleteInspection={() => openInspectionDialog(selectedReturn)}
              onCancel={() => openCancelDialog(selectedReturn)}
              receiving={receiving}
              startingInspection={startingInspection}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Approve Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('approve')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('confirmAction')}</p>
            <div>
              <Label>{t('adminNotes')}</Label>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={t('adminNotes')}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)} disabled={approving}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={handleApprove} disabled={approving}>
              {approving ? '...' : t('approve')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('reject')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('confirmAction')}</p>
            <div>
              <Label>{t('adminNotes')} *</Label>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={t('adminNotes')}
                rows={3}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)} disabled={rejecting}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={rejecting || !adminNotes.trim()}
            >
              {rejecting ? '...' : t('reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cancel')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('confirmAction')}</p>
            <div>
              <Label>{t('cancelReason')}</Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={t('cancelReason')}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)} disabled={cancelling}>
              {tCommon('cancel')}
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling}>
              {cancelling ? '...' : t('cancel')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Inspection Dialog */}
      {selectedReturn && inspectionDialogOpen && (
        <CompleteInspectionDialog
          open={inspectionDialogOpen}
          onOpenChange={setInspectionDialogOpen}
          returnData={selectedReturn}
          t={t}
          tCommon={tCommon}
          executing={completingInspection}
          onSubmit={async (input) => {
            const result = await executeCompleteInspection({ input });
            handleMutationResult(result.data?.completeReturnInspection, {
              successType: 'CompleteInspectionSuccess',
              successMessage: t('inspectionCompleted'),
              onSuccess: () => {
                setInspectionDialogOpen(false);
                setSheetOpen(false);
                refreshData();
              },
            });
          }}
        />
      )}
    </div>
  );
}

// ── Return Detail Panel ────────────────────────────────────────

function ReturnDetailPanel({
  returnData,
  t,
  tCommon,
  onApprove,
  onReject,
  onReceive,
  onStartInspection,
  onCompleteInspection,
  onCancel,
  receiving,
  startingInspection,
}: {
  readonly returnData: ReturnRow;
  readonly t: ReturnType<typeof useTranslations<'returns'>>;
  readonly tCommon: ReturnType<typeof useTranslations<'common'>>;
  readonly onApprove: () => void;
  readonly onReject: () => void;
  readonly onReceive: () => void;
  readonly onStartInspection: () => void;
  readonly onCompleteInspection: () => void;
  readonly onCancel: () => void;
  readonly receiving: boolean;
  readonly startingInspection: boolean;
}) {
  const statusText = t(`status_${returnData.status}` as Parameters<typeof t>[0]);
  const isTerminal = TERMINAL_STATUSES.includes(returnData.status);

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t('details')}</SheetTitle>
        <SheetDescription>
          <span className="font-mono text-xs">{returnData.id}</span>
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-6 px-4 pb-4">
        {/* Status & Meta */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{tCommon('status')}</span>
            <ReturnStatusBadge status={returnData.status} label={statusText} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{t('orderId')}</span>
            <span className="font-mono text-xs">{truncateId(returnData.orderId)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{t('reason')}</span>
            <span className="text-sm">{returnData.reason}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{tCommon('created')}</span>
            <span className="text-sm">{formatDate(returnData.createdAt)}</span>
          </div>
          {returnData.refundAmount != null && returnData.currencyCode && (
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t('refundAmount')}</span>
              <span className="text-sm font-semibold">
                {formatMoney(returnData.refundAmount, returnData.currencyCode)}
              </span>
            </div>
          )}
          {returnData.adminNotes && (
            <div>
              <span className="text-sm font-medium">{t('adminNotes')}</span>
              <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">
                {returnData.adminNotes}
              </p>
            </div>
          )}
        </div>

        <Separator />

        {/* Items */}
        <div>
          <h3 className="text-sm font-semibold mb-2">{t('items')}</h3>
          <div className="space-y-3">
            {returnData.items.map((item) => (
              <div key={item.id} className="rounded-md border p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('orderItemId')}</span>
                  <span className="font-mono text-xs">{truncateId(item.orderItemId)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('quantity')}</span>
                  <span>{item.quantity}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('reason')}</span>
                  <span>{t(`reason_${item.reason}` as Parameters<typeof t>[0])}</span>
                </div>
                {item.condition && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('condition')}</span>
                    <span>{t(`condition_${item.condition}` as Parameters<typeof t>[0])}</span>
                  </div>
                )}
                {item.note && (
                  <p className="text-muted-foreground text-xs mt-1">{item.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Shipment */}
        {returnData.shipment && (
          <>
            <Separator />
            <div>
              <h3 className="text-sm font-semibold mb-2">{t('shipment')}</h3>
              <div className="rounded-md border p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('carrier')}</span>
                  <span>{returnData.shipment.carrier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('trackingNumber')}</span>
                  <span className="font-mono text-xs">{returnData.shipment.trackingNumber}</span>
                </div>
                {returnData.shipment.shippedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('shippedAt')}</span>
                    <span>{formatDate(returnData.shipment.shippedAt)}</span>
                  </div>
                )}
                {returnData.shipment.receivedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('receivedAt')}</span>
                    <span>{formatDate(returnData.shipment.receivedAt)}</span>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Action Buttons */}
        <div className="space-y-2">
          {returnData.status === 'REQUESTED' && (
            <div className="flex gap-2">
              <Button className="flex-1" onClick={onApprove}>
                {t('approve')}
              </Button>
              <Button variant="destructive" className="flex-1" onClick={onReject}>
                {t('reject')}
              </Button>
            </div>
          )}
          {returnData.status === 'ITEMS_SHIPPED' && (
            <Button className="w-full" onClick={onReceive} disabled={receiving}>
              {receiving ? '...' : t('receive')}
            </Button>
          )}
          {returnData.status === 'ITEMS_RECEIVED' && (
            <Button className="w-full" onClick={onStartInspection} disabled={startingInspection}>
              {startingInspection ? '...' : t('startInspection')}
            </Button>
          )}
          {returnData.status === 'INSPECTING' && (
            <Button className="w-full" onClick={onCompleteInspection}>
              {t('completeInspection')}
            </Button>
          )}
          {!isTerminal && (
            <Button variant="outline" className="w-full" onClick={onCancel}>
              {t('cancel')}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

// ── Complete Inspection Dialog ──────────────────────────────────

function CompleteInspectionDialog({
  open,
  onOpenChange,
  returnData,
  t,
  tCommon,
  executing,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly returnData: ReturnRow;
  readonly t: ReturnType<typeof useTranslations<'returns'>>;
  readonly tCommon: ReturnType<typeof useTranslations<'common'>>;
  readonly executing: boolean;
  readonly onSubmit: (input: {
    returnRequestId: string;
    itemConditions: ReadonlyArray<{ returnItemId: string; condition: string }>;
    refundAmount: number;
    adminNotes?: string;
    restockItems?: ReadonlyArray<{ returnItemId: string; warehouseId: string }>;
  }) => void;
}) {
  const [refundAmount, setRefundAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [itemConditions, setItemConditions] = useState<ItemConditionEntry[]>(
    () => returnData.items.map((item) => ({ returnItemId: item.id, condition: 'LIKE_NEW' as ItemCondition })),
  );
  const [restockEntries, setRestockEntries] = useState<RestockEntry[]>(
    () => returnData.items.map((item) => ({ returnItemId: item.id, enabled: false, warehouseId: '' })),
  );

  // Fetch warehouses for restock selection
  const [{ data: whData }] = useQuery({ query: WAREHOUSES_QUERY });
  const warehouses: ReadonlyArray<Warehouse> = useMemo(
    () => (whData?.warehouses ?? []).filter((w: Warehouse) => w.isActive),
    [whData],
  );

  function updateItemCondition(returnItemId: string, condition: ItemCondition) {
    setItemConditions((prev) =>
      prev.map((entry) =>
        entry.returnItemId === returnItemId
          ? { ...entry, condition }
          : entry,
      ),
    );
  }

  function updateRestockEnabled(returnItemId: string, enabled: boolean) {
    setRestockEntries((prev) =>
      prev.map((entry) =>
        entry.returnItemId === returnItemId
          ? { ...entry, enabled }
          : entry,
      ),
    );
  }

  function updateRestockWarehouse(returnItemId: string, warehouseId: string) {
    setRestockEntries((prev) =>
      prev.map((entry) =>
        entry.returnItemId === returnItemId
          ? { ...entry, warehouseId }
          : entry,
      ),
    );
  }

  function handleSubmit() {
    const parsedAmount = parseInt(refundAmount, 10);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    const restockItems = restockEntries
      .filter((entry) => entry.enabled && entry.warehouseId)
      .map((entry) => ({ returnItemId: entry.returnItemId, warehouseId: entry.warehouseId }));

    onSubmit({
      returnRequestId: returnData.id,
      itemConditions: itemConditions.map((ic) => ({
        returnItemId: ic.returnItemId,
        condition: ic.condition,
      })),
      refundAmount: parsedAmount,
      ...(notes.trim() ? { adminNotes: notes.trim() } : {}),
      ...(restockItems.length > 0 ? { restockItems } : {}),
    });
  }

  const isValid =
    refundAmount.trim() !== '' &&
    !isNaN(parseInt(refundAmount, 10)) &&
    parseInt(refundAmount, 10) > 0 &&
    itemConditions.every((ic) => ic.condition);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('completeInspection')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Item Conditions */}
          <div>
            <h4 className="text-sm font-semibold mb-3">{t('itemConditions')}</h4>
            <div className="space-y-4">
              {returnData.items.map((item, idx) => {
                const conditionEntry = itemConditions[idx];
                const restockEntry = restockEntries[idx];

                return (
                  <div key={item.id} className="rounded-md border p-3 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t('orderItemId')}: {truncateId(item.orderItemId)}
                      </span>
                      <span>
                        {t('quantity')}: {item.quantity}
                      </span>
                    </div>

                    {/* Condition select */}
                    <div className="space-y-1">
                      <Label className="text-xs">{t('condition')}</Label>
                      <Select
                        value={conditionEntry?.condition ?? 'LIKE_NEW'}
                        onValueChange={(value) => updateItemCondition(item.id, value as ItemCondition)}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ITEM_CONDITIONS.map((cond) => (
                            <SelectItem key={cond} value={cond}>
                              {t(`condition_${cond}` as Parameters<typeof t>[0])}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Restock checkbox + warehouse */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id={`restock-${item.id}`}
                          checked={restockEntry?.enabled ?? false}
                          onCheckedChange={(checked) =>
                            updateRestockEnabled(item.id, checked === true)
                          }
                        />
                        <Label htmlFor={`restock-${item.id}`} className="text-xs">
                          {t('restockItem')}
                        </Label>
                      </div>
                      {restockEntry?.enabled && (
                        <Select
                          value={restockEntry.warehouseId}
                          onValueChange={(value) => updateRestockWarehouse(item.id, value)}
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue placeholder={t('selectWarehouse')} />
                          </SelectTrigger>
                          <SelectContent>
                            {warehouses.map((wh) => (
                              <SelectItem key={wh.id} value={wh.id}>
                                {wh.name} ({wh.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Refund Amount */}
          <div className="space-y-1">
            <Label>{t('refundAmount')} ({t('inCents')}) *</Label>
            <Input
              type="number"
              min="1"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              placeholder="e.g. 2999"
            />
          </div>

          {/* Admin Notes */}
          <div className="space-y-1">
            <Label>{t('adminNotes')}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('adminNotes')}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={executing}>
            {tCommon('cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={executing || !isValid}>
            {executing ? '...' : t('completeInspection')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
