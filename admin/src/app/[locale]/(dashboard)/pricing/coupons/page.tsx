'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Ban, Ticket } from 'lucide-react';
import {
  COUPONS_QUERY,
  CREATE_COUPON_MUTATION,
  DEACTIVATE_COUPON_MUTATION,
  DISCOUNTS_QUERY,
} from '@/operations/pricing';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CouponForm, type CouponFormValues } from '@/components/forms/coupon-form';

interface CouponRow {
  readonly id: string;
  readonly discountId: string;
  readonly code: string;
  readonly usageLimit: number | null;
  readonly usageCount: number;
  readonly usageLimitPerCustomer: number | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

interface DiscountOption {
  readonly id: string;
  readonly name: string;
}

export default function CouponsPage() {
  const t = useTranslations('coupons');
  const tCommon = useTranslations('common');

  const [createOpen, setCreateOpen] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: COUPONS_QUERY,
    variables: {},
  });

  const [{ data: discountsData }] = useQuery({
    query: DISCOUNTS_QUERY,
    variables: { includeInactive: false },
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_COUPON_MUTATION);
  const [{ fetching: deactivating }, executeDeactivate] = useMutation(DEACTIVATE_COUPON_MUTATION);

  const coupons: ReadonlyArray<CouponRow> = useMemo(() => data?.coupons ?? [], [data]);

  const discounts: ReadonlyArray<DiscountOption> = useMemo(
    () =>
      (discountsData?.discounts ?? []).map((d: DiscountOption) => ({
        id: d.id,
        name: d.name,
      })),
    [discountsData],
  );

  const columns: ColumnDef<CouponRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'code',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('couponCode')} />,
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono">
            {row.original.code}
          </Badge>
        ),
      },
      {
        accessorKey: 'discountId',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('discount')} />,
        cell: ({ row }) => {
          const discount = discounts.find((d) => d.id === row.original.discountId);
          return <span>{discount?.name ?? row.original.discountId}</span>;
        },
      },
      {
        accessorKey: 'usageLimit',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('usageLimit')} />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.usageLimit ?? '-'}</span>
        ),
      },
      {
        accessorKey: 'usageCount',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('usageCount')} />,
        cell: ({ row }) => row.original.usageCount,
      },
      {
        accessorKey: 'usageLimitPerCustomer',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('usageLimitPerCustomer')} />
        ),
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.usageLimitPerCustomer ?? '-'}</span>
        ),
      },
      {
        accessorKey: 'isActive',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('isActive')} />,
        cell: ({ row }) => <span>{row.original.isActive ? tCommon('yes') : tCommon('no')}</span>,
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
        cell: ({ row }) =>
          row.original.isActive ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => setDeactivateTarget(row.original.id)}
                >
                  <Ban className="mr-2 h-4 w-4" />
                  {t('deactivate')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      },
    ],
    [t, tCommon, discounts],
  );

  const { table } = useDataTable({
    data: coupons as CouponRow[],
    columns,
  });

  const handleCreate = useCallback(
    async (values: CouponFormValues) => {
      const input = {
        code: values.code,
        discountId: values.discountId,
        usageLimit:
          values.usageLimit !== '' && values.usageLimit != null ? values.usageLimit : undefined,
        usageLimitPerCustomer: values.usageLimitPerCustomer ?? undefined,
        isActive: values.isActive,
      };

      const result = await executeCreate({ input });
      handleMutationResult(result.data?.createCoupon, {
        successType: 'CreateCouponSuccess',
        successMessage: t('couponCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleDeactivate = useCallback(async () => {
    if (!deactivateTarget) return;

    const result = await executeDeactivate({ id: deactivateTarget });
    handleMutationResult(result.data?.deactivateCoupon, {
      successType: 'DeactivateCouponSuccess',
      successMessage: t('couponDeactivated'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeactivateTarget(null);
  }, [deactivateTarget, executeDeactivate, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton />;

  if (coupons.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Ticket}
          title={t('noCoupons')}
          description={t('noCouponsDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newCoupon')}
            </Button>
          }
        />
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('newCoupon')}</DialogTitle>
            </DialogHeader>
            <CouponForm onSubmit={handleCreate} isLoading={creating} discounts={discounts} />
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newCoupon')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="code" />} />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('newCoupon')}</DialogTitle>
          </DialogHeader>
          <CouponForm onSubmit={handleCreate} isLoading={creating} discounts={discounts} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
        title={t('deactivateCoupon')}
        description={t('deactivateCouponDescription')}
        loading={deactivating}
        onConfirm={handleDeactivate}
      />
    </div>
  );
}
