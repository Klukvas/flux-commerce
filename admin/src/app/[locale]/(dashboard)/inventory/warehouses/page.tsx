'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Pencil, Warehouse } from 'lucide-react';
import {
  WAREHOUSES_QUERY,
  CREATE_WAREHOUSE_MUTATION,
  UPDATE_WAREHOUSE_MUTATION,
} from '@/operations/inventory';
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
import { WarehouseForm, type WarehouseFormValues } from '@/components/forms/warehouse-form';

interface WarehouseRow {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly address1: string | null;
  readonly city: string | null;
  readonly countryCode: string | null;
  readonly isActive: boolean;
  readonly priority: number;
  readonly createdAt: string;
}

interface EditTarget {
  readonly id: string;
  readonly defaultValues: Partial<WarehouseFormValues>;
}

export default function WarehousesPage() {
  const t = useTranslations('warehousesPage');
  const tCommon = useTranslations('common');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: WAREHOUSES_QUERY,
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_WAREHOUSE_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_WAREHOUSE_MUTATION);

  const warehouses: ReadonlyArray<WarehouseRow> = useMemo(() => data?.warehouses ?? [], [data]);

  const openEdit = useCallback((warehouse: WarehouseRow) => {
    setEditTarget({
      id: warehouse.id,
      defaultValues: {
        name: warehouse.name,
        code: warehouse.code,
        address1: warehouse.address1 ?? '',
        city: warehouse.city ?? '',
        countryCode: warehouse.countryCode ?? '',
        isActive: warehouse.isActive,
        priority: warehouse.priority,
      },
    });
  }, []);

  const columns: ColumnDef<WarehouseRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('warehouseName')} />
        ),
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'code',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('warehouseCode')} />
        ),
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono">
            {row.original.code}
          </Badge>
        ),
      },
      {
        accessorKey: 'city',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('city')} />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.city ?? '-'}</span>
        ),
      },
      {
        accessorKey: 'countryCode',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('countryCode')} />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.countryCode ?? '-'}</span>
        ),
      },
      {
        accessorKey: 'isActive',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('isActive')} />,
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'default' : 'secondary'}>
            {row.original.isActive ? tCommon('yes') : tCommon('no')}
          </Badge>
        ),
      },
      {
        accessorKey: 'priority',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('priority')} />,
        cell: ({ row }) => <span>{row.original.priority}</span>,
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={tCommon('created')} />
        ),
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.original.createdAt)}</span>
        ),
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
              <DropdownMenuItem onClick={() => openEdit(row.original)}>
                <Pencil className="mr-2 h-4 w-4" />
                {tCommon('edit')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon, openEdit],
  );

  const { table } = useDataTable({
    data: warehouses as WarehouseRow[],
    columns,
  });

  const handleCreate = useCallback(
    async (values: WarehouseFormValues) => {
      const input = {
        name: values.name,
        code: values.code,
        address1: values.address1 || undefined,
        address2: values.address2 || undefined,
        city: values.city || undefined,
        state: values.state || undefined,
        postalCode: values.postalCode || undefined,
        countryCode: values.countryCode || undefined,
        isActive: values.isActive,
        priority: values.priority,
      };

      const result = await executeCreate({ input });
      handleMutationResult(result.data?.createWarehouse, {
        successType: 'CreateWarehouseSuccess',
        successMessage: t('warehouseCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleUpdate = useCallback(
    async (values: WarehouseFormValues) => {
      if (!editTarget) return;

      const input = {
        name: values.name,
        address1: values.address1 || undefined,
        address2: values.address2 || undefined,
        city: values.city || undefined,
        state: values.state || undefined,
        postalCode: values.postalCode || undefined,
        countryCode: values.countryCode || undefined,
        isActive: values.isActive,
        priority: values.priority,
      };

      const result = await executeUpdate({ id: editTarget.id, input });
      handleMutationResult(result.data?.updateWarehouse, {
        successType: 'UpdateWarehouseSuccess',
        successMessage: t('warehouseUpdated'),
        onSuccess: () => {
          setEditTarget(null);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [editTarget, executeUpdate, t, reexecuteQuery],
  );

  if (fetching) return <LoadingSkeleton />;

  if (warehouses.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Warehouse}
          title={t('noWarehouses')}
          description={t('noWarehousesDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newWarehouse')}
            </Button>
          }
        />
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('newWarehouse')}</DialogTitle>
            </DialogHeader>
            <WarehouseForm onSubmit={handleCreate} isLoading={creating} />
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
          {t('newWarehouse')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="name" />} />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('newWarehouse')}</DialogTitle>
          </DialogHeader>
          <WarehouseForm onSubmit={handleCreate} isLoading={creating} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('editWarehouse')}</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <WarehouseForm
              defaultValues={editTarget.defaultValues}
              onSubmit={handleUpdate}
              isLoading={updating}
              isEdit
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
