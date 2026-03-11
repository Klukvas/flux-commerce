'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, MoreHorizontal, Pencil, Trash2, Coins } from 'lucide-react';
import {
  CURRENCIES_QUERY,
  CREATE_CURRENCY_MUTATION,
  UPDATE_CURRENCY_MUTATION,
  DELETE_CURRENCY_MUTATION,
} from '@/operations/pricing';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
  FormDescription,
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

interface CurrencyRow {
  readonly code: string;
  readonly name: string;
  readonly symbol: string;
  readonly decimalPlaces: number;
  readonly isActive: boolean;
}

interface EditTarget {
  readonly code: string;
  readonly defaultValues: Partial<CurrencyFormValues>;
}

const currencySchema = z.object({
  code: z
    .string()
    .min(3, 'Code must be 3 characters')
    .max(3, 'Code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Must be 3 uppercase letters'),
  name: z.string().min(1, 'Name is required').max(50),
  symbol: z.string().min(1, 'Symbol is required').max(5),
  decimalPlaces: z.coerce.number().int().min(0).max(4),
});

type CurrencyFormValues = z.infer<typeof currencySchema>;

export default function CurrenciesPage() {
  const t = useTranslations('currencies');
  const tCommon = useTranslations('common');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: CURRENCIES_QUERY,
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_CURRENCY_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_CURRENCY_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_CURRENCY_MUTATION);

  const currencies: ReadonlyArray<CurrencyRow> = useMemo(() => data?.currencies ?? [], [data]);

  const openEdit = useCallback((currency: CurrencyRow) => {
    setEditTarget({
      code: currency.code,
      defaultValues: {
        code: currency.code,
        name: currency.name,
        symbol: currency.symbol,
        decimalPlaces: currency.decimalPlaces,
      },
    });
  }, []);

  const columns: ColumnDef<CurrencyRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'code',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('code')} />,
        cell: ({ row }) => <Badge variant="outline">{row.original.code}</Badge>,
      },
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('name')} />,
        cell: ({ row }) => <span>{row.original.name}</span>,
      },
      {
        accessorKey: 'symbol',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('symbol')} />,
        cell: ({ row }) => <span>{row.original.symbol}</span>,
      },
      {
        accessorKey: 'decimalPlaces',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('decimalPlaces')} />
        ),
        cell: ({ row }) => <span>{row.original.decimalPlaces}</span>,
      },
      {
        accessorKey: 'isActive',
        header: ({ column }) => <DataTableColumnHeader column={column} title={tCommon('status')} />,
        cell: ({ row }) => <span>{row.original.isActive ? tCommon('yes') : tCommon('no')}</span>,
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
                onClick={() => setDeleteTarget(row.original.code)}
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
    data: currencies as CurrencyRow[],
    columns,
  });

  const handleCreate = useCallback(
    async (values: CurrencyFormValues): Promise<boolean> => {
      const input = {
        code: values.code,
        name: values.name,
        symbol: values.symbol,
        decimalPlaces: values.decimalPlaces,
      };

      const result = await executeCreate({ input });
      return handleMutationResult(result.data?.createCurrency, {
        successType: 'CreateCurrencySuccess',
        successMessage: t('currencyCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleEdit = useCallback(
    async (values: CurrencyFormValues): Promise<boolean> => {
      if (!editTarget) return false;

      const input = {
        name: values.name,
        symbol: values.symbol,
        decimalPlaces: values.decimalPlaces,
      };

      const result = await executeUpdate({ code: editTarget.code, input });
      return handleMutationResult(result.data?.updateCurrency, {
        successType: 'UpdateCurrencySuccess',
        successMessage: t('currencyUpdated'),
        onSuccess: () => {
          setEditTarget(null);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [editTarget, executeUpdate, t, reexecuteQuery],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;

    const result = await executeDelete({ code: deleteTarget });
    handleMutationResult(result.data?.deleteCurrency, {
      successType: 'DeleteCurrencySuccess',
      successMessage: t('currencyDeleted'),
      onSuccess: () => {
        setDeleteTarget(null);
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton />;

  if (currencies.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Coins}
          title={t('noCurrencies')}
          description={t('noCurrenciesDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newCurrency')}
            </Button>
          }
        />
        <CurrencyDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={t('newCurrency')}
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
          {t('newCurrency')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="name" />} />

      <CurrencyDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t('newCurrency')}
        isLoading={creating}
        onSubmit={handleCreate}
      />

      <CurrencyDialog
        key={editTarget?.code ?? 'edit'}
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        title={t('editCurrency')}
        defaultValues={editTarget?.defaultValues}
        isLoading={updating}
        onSubmit={handleEdit}
        isEdit
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteCurrency')}
        description={t('deleteCurrencyDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function CurrencyDialog({
  open,
  onOpenChange,
  title,
  defaultValues,
  isLoading,
  onSubmit,
  isEdit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly defaultValues?: Partial<CurrencyFormValues>;
  readonly isLoading: boolean;
  readonly onSubmit: (values: CurrencyFormValues) => Promise<boolean>;
  readonly isEdit?: boolean;
}) {
  const t = useTranslations('currencies');
  const tCommon = useTranslations('common');

  const form = useForm<CurrencyFormValues>({
    resolver: zodResolver(currencySchema) as Resolver<CurrencyFormValues>,
    defaultValues: {
      code: '',
      name: '',
      symbol: '',
      decimalPlaces: 2,
      ...defaultValues,
    },
  });

  const handleSubmit = useCallback(
    async (values: CurrencyFormValues) => {
      const ok = await onSubmit(values);
      if (ok) form.reset();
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
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('code')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('codePlaceholder')} disabled={isEdit} {...field} />
                  </FormControl>
                  <FormDescription>{t('codeHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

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
              name="symbol"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('symbol')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('symbolPlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decimalPlaces"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('decimalPlaces')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} max={4} {...field} />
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
