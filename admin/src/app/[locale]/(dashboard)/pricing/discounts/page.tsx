'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Pencil, Trash2, Percent } from 'lucide-react';
import {
  DISCOUNTS_QUERY,
  CREATE_DISCOUNT_MUTATION,
  UPDATE_DISCOUNT_MUTATION,
  DELETE_DISCOUNT_MUTATION,
} from '@/operations/pricing';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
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
import { DiscountForm, type DiscountFormValues } from '@/components/forms/discount-form';

interface DiscountRow {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly value: number;
  readonly scope: string | null;
  readonly minimumOrderAmount: number | null;
  readonly maximumDiscountAmount: number | null;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

const TYPE_DISPLAY_MAP: Record<string, string> = {
  PERCENTAGE: 'percentage',
  FIXED_AMOUNT: 'fixedAmount',
  FREE_SHIPPING: 'freeShipping',
};

const SCOPE_DISPLAY_MAP: Record<string, string> = {
  ORDER: 'scopeOrder',
  PRODUCT: 'scopeProduct',
  SHIPPING: 'scopeShipping',
};

export default function DiscountsPage() {
  const t = useTranslations('discounts');
  const tCommon = useTranslations('common');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DiscountRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(true);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: DISCOUNTS_QUERY,
    variables: { includeInactive: showInactive },
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_DISCOUNT_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_DISCOUNT_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_DISCOUNT_MUTATION);

  const discounts: ReadonlyArray<DiscountRow> = useMemo(() => data?.discounts ?? [], [data]);

  const columns: ColumnDef<DiscountRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('name')} />,
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'type',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('type')} />,
        cell: ({ row }) => (
          <Badge>{t(TYPE_DISPLAY_MAP[row.original.type] ?? row.original.type)}</Badge>
        ),
      },
      {
        accessorKey: 'value',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('value')} />,
        cell: ({ row }) => {
          if (row.original.type === 'PERCENTAGE') return `${row.original.value}%`;
          if (row.original.type === 'FREE_SHIPPING') return '-';
          return row.original.value;
        },
      },
      {
        accessorKey: 'scope',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('scope')} />,
        cell: ({ row }) =>
          row.original.scope ? (
            <Badge variant="outline">
              {t(SCOPE_DISPLAY_MAP[row.original.scope] ?? row.original.scope)}
            </Badge>
          ) : (
            <span className="text-muted-foreground">-</span>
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
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditTarget(row.original)}>
                <Pencil className="mr-2 h-4 w-4" />
                {tCommon('edit')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setDeleteTarget(row.original.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon],
  );

  const { table } = useDataTable({
    data: discounts as DiscountRow[],
    columns,
  });

  const buildInput = useCallback(
    (values: DiscountFormValues) => ({
      name: values.name,
      type: values.type,
      value: values.value,
      scope: values.scope || undefined,
      minimumOrderAmount:
        values.minimumOrderAmount !== '' && values.minimumOrderAmount != null
          ? values.minimumOrderAmount
          : undefined,
      maximumDiscountAmount: values.maximumDiscountAmount ?? undefined,
      startsAt: values.startsAt || undefined,
      endsAt: values.endsAt || undefined,
      isActive: values.isActive,
    }),
    [],
  );

  const handleCreate = useCallback(
    async (values: DiscountFormValues) => {
      const input = buildInput(values);
      const result = await executeCreate({ input });
      handleMutationResult(result.data?.createDiscount, {
        successType: 'CreateDiscountSuccess',
        successMessage: t('discountCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery, buildInput],
  );

  const handleUpdate = useCallback(
    async (values: DiscountFormValues) => {
      if (!editTarget) return;

      const input = buildInput(values);
      const result = await executeUpdate({ id: editTarget.id, input });
      handleMutationResult(result.data?.updateDiscount, {
        successType: 'UpdateDiscountSuccess',
        successMessage: t('discountUpdated'),
        onSuccess: () => {
          setEditTarget(null);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [editTarget, executeUpdate, t, reexecuteQuery, buildInput],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;

    const result = await executeDelete({ id: deleteTarget });
    handleMutationResult(result.data?.deleteDiscount, {
      successType: 'DeleteDiscountSuccess',
      successMessage: t('discountDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  const editDefaultValues = useMemo<Partial<DiscountFormValues> | undefined>(() => {
    if (!editTarget) return undefined;
    return {
      name: editTarget.name,
      type: editTarget.type as DiscountFormValues['type'],
      value: editTarget.value,
      scope: (editTarget.scope as DiscountFormValues['scope']) ?? undefined,
      minimumOrderAmount: editTarget.minimumOrderAmount ?? '',
      maximumDiscountAmount: editTarget.maximumDiscountAmount ?? undefined,
      startsAt: editTarget.startsAt ?? '',
      endsAt: editTarget.endsAt ?? '',
      isActive: editTarget.isActive,
    };
  }, [editTarget]);

  if (fetching) return <LoadingSkeleton />;

  if (discounts.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Percent}
          title={t('noDiscounts')}
          description={t('noDiscountsDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newDiscount')}
            </Button>
          }
        />
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('newDiscount')}</DialogTitle>
            </DialogHeader>
            <DiscountForm onSubmit={handleCreate} isLoading={creating} />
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
          {t('newDiscount')}
        </Button>
      </div>

      <DataTable
        table={table}
        toolbar={
          <DataTableToolbar table={table} searchColumn="name">
            <div className="flex items-center gap-2">
              <Switch id="show-inactive" checked={showInactive} onCheckedChange={setShowInactive} />
              <Label htmlFor="show-inactive">{t('showInactive')}</Label>
            </div>
          </DataTableToolbar>
        }
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('newDiscount')}</DialogTitle>
          </DialogHeader>
          <DiscountForm onSubmit={handleCreate} isLoading={creating} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editDiscount')}</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <DiscountForm
              defaultValues={editDefaultValues}
              onSubmit={handleUpdate}
              isLoading={updating}
              isEdit
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteDiscount')}
        description={t('deleteDiscountDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
