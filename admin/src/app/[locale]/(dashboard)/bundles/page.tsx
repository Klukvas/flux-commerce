'use client';

import { useMemo, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Pencil, Trash2, Boxes } from 'lucide-react';
import { BUNDLES_QUERY, DELETE_BUNDLE_MUTATION } from '@/operations/bundles';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { CursorPagination } from '@/components/shared/cursor-pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface BundleRow {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: string;
  readonly items: readonly { readonly id: string }[];
  readonly prices: readonly { readonly currencyCode: string; readonly amount: number }[];
  readonly createdAt: string;
}

export default function BundlesPage() {
  const t = useTranslations('bundles');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: BUNDLES_QUERY,
    variables: { first: pageSize, after: cursor },
  });

  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_BUNDLE_MUTATION);

  const bundles: readonly BundleRow[] = useMemo(
    () => data?.bundles?.edges?.map((e: { node: BundleRow }) => e.node) ?? [],
    [data],
  );

  const pageInfo = data?.bundles?.pageInfo;
  const totalCount = data?.bundles?.totalCount ?? 0;

  function formatPrice(
    prices: readonly { readonly currencyCode: string; readonly amount: number }[],
  ) {
    if (prices.length === 0) return '—';
    const p = prices[0];
    return `${(p.amount / 100).toFixed(2)} ${p.currencyCode}`;
  }

  const columns: ColumnDef<BundleRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('bundleName')} />,
        cell: ({ row }) => (
          <Link
            href={`/${locale}/bundles/${row.original.id}`}
            className="font-medium hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        id: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={tCommon('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'itemsCount',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('items')} />,
        cell: ({ row }) => row.original.items.length,
      },
      {
        id: 'price',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('price')} />,
        cell: ({ row }) => formatPrice(row.original.prices),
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
        header: () => <span className="sr-only">{tCommon('actions')}</span>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/${locale}/bundles/${row.original.id}`}>
                    <Pencil className="mr-2 h-4 w-4" />
                    {tCommon('edit')}
                  </Link>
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
          </div>
        ),
      },
    ],
    [t, tCommon, locale],
  );

  const { table } = useDataTable({ data: bundles as BundleRow[], columns });

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await executeDelete({ id: deleteTarget });
    handleMutationResult(result.data?.deleteBundle, {
      successType: 'DeleteBundleSuccess',
      successMessage: t('bundleDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }

  if (fetching) return <LoadingSkeleton />;

  if (bundles.length === 0 && !cursor) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Boxes}
          title={t('noBundles')}
          description={t('noBundlesDescription')}
          action={
            <Button asChild>
              <Link href={`/${locale}/bundles/new`}>
                <Plus className="mr-2 h-4 w-4" />
                {t('newBundle')}
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button asChild>
          <Link href={`/${locale}/bundles/new`}>
            <Plus className="mr-2 h-4 w-4" />
            {t('newBundle')}
          </Link>
        </Button>
      </div>

      <DataTable table={table} pagination={false} />

      <CursorPagination
        pageInfo={pageInfo}
        totalCount={totalCount}
        cursor={cursor}
        setCursor={setCursor}
        cursorStack={cursorStack}
        setCursorStack={setCursorStack}
        pageSize={pageSize}
        setPageSize={setPageSize}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteBundle')}
        description={t('deleteBundleDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
