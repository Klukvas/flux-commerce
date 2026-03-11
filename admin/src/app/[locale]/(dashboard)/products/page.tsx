'use client';

import { useMemo, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import { Plus, MoreHorizontal, Pencil, Trash2, Package, Search } from 'lucide-react';
import { PRODUCTS_QUERY, DELETE_PRODUCT_MUTATION } from '@/operations/products';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { formatMoney } from '@/lib/utils/format-money';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CursorPagination } from '@/components/shared/cursor-pagination';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  createdAt: string;
  priceRange?: {
    min: { amount: number; currency: string };
    max: { amount: number; currency: string };
  } | null;
  variants: Array<{ id: string; sku: string }>;
  categories: Array<{ id: string; name: string }>;
}

export default function ProductsPage() {
  const t = useTranslations('products');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const filter = useMemo(() => {
    if (!searchQuery) return undefined;
    return { search: searchQuery };
  }, [searchQuery]);

  const [{ data, fetching }, reexecute] = useQuery({
    query: PRODUCTS_QUERY,
    variables: { first: pageSize, after: cursor, filter },
  });

  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_PRODUCT_MUTATION);

  const products: ProductRow[] = useMemo(
    () => data?.products?.edges?.map((e: { node: ProductRow }) => e.node) ?? [],
    [data],
  );

  const pageInfo = data?.products?.pageInfo;
  const totalCount = data?.products?.totalCount ?? 0;

  const columns: ColumnDef<ProductRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('productName')} />,
        cell: ({ row }) => (
          <Link
            href={`/${locale}/products/${row.original.id}`}
            className="font-medium hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'price',
        header: t('price'),
        cell: ({ row }) => {
          const range = row.original.priceRange;
          if (!range) return '—';
          if (range.min.amount === range.max.amount) {
            return formatMoney(range.min.amount, range.min.currency);
          }
          return `${formatMoney(range.min.amount, range.min.currency)} – ${formatMoney(range.max.amount, range.max.currency)}`;
        },
      },
      {
        id: 'variants',
        header: t('variants'),
        cell: ({ row }) => {
          const variants = row.original.variants;
          if (variants.length === 0) return '—';
          return (
            <div className="space-y-0.5">
              {variants.map((v) => (
                <p key={v.id} className="text-xs font-medium">
                  {v.sku}
                </p>
              ))}
            </div>
          );
        },
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Created" />,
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
              <DropdownMenuItem asChild>
                <Link href={`/${locale}/products/${row.original.id}`}>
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
        ),
      },
    ],
    [t, tCommon, locale],
  );

  const { table } = useDataTable({
    data: products,
    columns,
    defaultPageSize: 100,
  });

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await executeDelete({ id: deleteTarget });
    const payload = result.data?.deleteProduct;
    if (payload?.__typename === 'DeleteProductSuccess') {
      toast.success(t('productDeleted'));
      setCursor(null);
      setCursorStack([]);
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? tCommon('error'));
    }
    setDeleteTarget(null);
  }

  function handleSearch() {
    setSearchQuery(searchInput.trim());
    setCursor(null);
    setCursorStack([]);
  }

  if (fetching && !data) return <LoadingSkeleton />;

  if (products.length === 0 && !cursor && !searchQuery) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Package}
          title={t('noProducts')}
          description={t('noProductsDescription')}
          action={
            <Button asChild>
              <Link href={`/${locale}/products/new`}>
                <Plus className="mr-2 h-4 w-4" />
                {t('newProduct')}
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
          <Link href={`/${locale}/products/new`}>
            <Plus className="mr-2 h-4 w-4" />
            {t('newProduct')}
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('searchPlaceholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-8"
          />
        </div>
        {searchQuery && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('');
              setSearchQuery('');
              setCursor(null);
              setCursorStack([]);
            }}
          >
            {tCommon('reset')}
          </Button>
        )}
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
        title={t('deleteProduct')}
        description={t('deleteProductDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
