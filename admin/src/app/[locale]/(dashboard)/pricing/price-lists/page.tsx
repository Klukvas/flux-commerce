'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, MoreHorizontal, Pencil, Trash2, DollarSign } from 'lucide-react';
import {
  PRICE_LISTS_QUERY,
  CREATE_PRICE_LIST_MUTATION,
  UPDATE_PRICE_LIST_MUTATION,
  DELETE_PRICE_LIST_MUTATION,
} from '@/operations/pricing';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface PriceListRow {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly currencyCode: string;
  readonly isDefault: boolean;
  readonly priority: number;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly createdAt: string;
}

interface EditTarget {
  readonly id: string;
  readonly defaultValues: Partial<PriceListFormValues>;
}

const priceListSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().optional().or(z.literal('')),
  currencyCode: z
    .string()
    .min(3, 'Must be 3 characters')
    .max(3, 'Must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Must be 3 uppercase letters'),
  isDefault: z.boolean().default(false),
  priority: z.coerce.number().int().min(0).default(0),
  startsAt: z.string().optional().or(z.literal('')),
  endsAt: z.string().optional().or(z.literal('')),
});

type PriceListFormValues = z.infer<typeof priceListSchema>;

export default function PriceListsPage() {
  const t = useTranslations('priceLists');
  const tCommon = useTranslations('common');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: PRICE_LISTS_QUERY,
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_PRICE_LIST_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_PRICE_LIST_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_PRICE_LIST_MUTATION);

  const priceLists: ReadonlyArray<PriceListRow> = useMemo(() => data?.priceLists ?? [], [data]);

  const openEdit = useCallback((priceList: PriceListRow) => {
    setEditTarget({
      id: priceList.id,
      defaultValues: {
        name: priceList.name,
        description: priceList.description ?? '',
        currencyCode: priceList.currencyCode,
        isDefault: priceList.isDefault,
        priority: priceList.priority,
        startsAt: priceList.startsAt ?? '',
        endsAt: priceList.endsAt ?? '',
      },
    });
  }, []);

  const columns: ColumnDef<PriceListRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('name')} />,
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'currencyCode',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('currencyCode')} />,
        cell: ({ row }) => <Badge variant="outline">{row.original.currencyCode}</Badge>,
      },
      {
        accessorKey: 'isDefault',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('isDefault')} />,
        cell: ({ row }) => <span>{row.original.isDefault ? tCommon('yes') : tCommon('no')}</span>,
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
    [t, tCommon, openEdit],
  );

  const { table } = useDataTable({
    data: priceLists as PriceListRow[],
    columns,
  });

  const buildInput = useCallback(
    (values: PriceListFormValues) => ({
      name: values.name,
      description: values.description || undefined,
      currencyCode: values.currencyCode,
      isDefault: values.isDefault,
      priority: values.priority,
      startsAt: values.startsAt || undefined,
      endsAt: values.endsAt || undefined,
    }),
    [],
  );

  const handleCreate = useCallback(
    async (values: PriceListFormValues) => {
      const input = buildInput(values);

      const result = await executeCreate({ input });
      handleMutationResult(result.data?.createPriceList, {
        successType: 'CreatePriceListSuccess',
        successMessage: t('priceListCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery, buildInput],
  );

  const handleEdit = useCallback(
    async (values: PriceListFormValues) => {
      if (!editTarget) return;

      const input = buildInput(values);

      const result = await executeUpdate({ id: editTarget.id, input });
      handleMutationResult(result.data?.updatePriceList, {
        successType: 'UpdatePriceListSuccess',
        successMessage: t('priceListUpdated'),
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
    handleMutationResult(result.data?.deletePriceList, {
      successType: 'DeletePriceListSuccess',
      successMessage: t('priceListDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton />;

  if (priceLists.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={DollarSign}
          title={t('noPriceLists')}
          description={t('noPriceListsDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newPriceList')}
            </Button>
          }
        />
        <PriceListDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={t('newPriceList')}
          isLoading={creating}
          onSubmit={handleCreate}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newPriceList')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="name" />} />

      <PriceListDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t('newPriceList')}
        isLoading={creating}
        onSubmit={handleCreate}
      />

      <PriceListDialog
        key={editTarget?.id ?? 'edit'}
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        title={t('editPriceList')}
        defaultValues={editTarget?.defaultValues}
        isLoading={updating}
        onSubmit={handleEdit}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deletePriceList')}
        description={t('deletePriceListDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function PriceListDialog({
  open,
  onOpenChange,
  title,
  defaultValues,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly defaultValues?: Partial<PriceListFormValues>;
  readonly isLoading: boolean;
  readonly onSubmit: (values: PriceListFormValues) => Promise<void>;
}) {
  const t = useTranslations('priceLists');
  const tCommon = useTranslations('common');

  const form = useForm<PriceListFormValues>({
    resolver: zodResolver(priceListSchema) as Resolver<PriceListFormValues>,
    defaultValues: {
      name: '',
      description: '',
      currencyCode: '',
      isDefault: false,
      priority: 0,
      startsAt: '',
      endsAt: '',
      ...defaultValues,
    },
  });

  const handleSubmit = useCallback(
    async (values: PriceListFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('name')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('description')}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currencyCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('currencyCode')}</FormLabel>
                  <FormControl>
                    <Input maxLength={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">{t('isDefault')}</FormLabel>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('priority')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="startsAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('startsAt')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="endsAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('endsAt')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? '...' : tCommon('save')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
