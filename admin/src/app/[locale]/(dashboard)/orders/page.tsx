'use client';

import { useMemo, useState } from 'react';
import { useQuery } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Eye, ShoppingCart, Search } from 'lucide-react';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { formatMoney } from '@/lib/utils/format-money';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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
import { CursorPagination } from '@/components/shared/cursor-pagination';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ADMIN_ORDERS_QUERY } from '@/operations/orders';

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'FULFILLED', 'CANCELLED'] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];

const STATUS_I18N_KEY: Record<OrderStatus, string> = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  FULFILLED: 'fulfilled',
  CANCELLED: 'cancelled',
};

interface OrderRow {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly totalAmount: number;
  readonly currencyCode: string;
  readonly customerEmail: string;
  readonly customerFirstName: string;
  readonly customerLastName: string;
  readonly itemCount: number;
  readonly createdAt: string;
}

export default function OrdersPage() {
  const t = useTranslations('orders');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(20);
  const [filterStatus, setFilterStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const queryInput = useMemo(
    () => ({
      first: pageSize,
      ...(cursor ? { after: cursor } : {}),
      ...(filterStatus !== 'ALL' ? { status: filterStatus } : {}),
      ...(searchQuery ? { search: searchQuery } : {}),
    }),
    [cursor, pageSize, filterStatus, searchQuery],
  );

  const [{ data, fetching }] = useQuery({
    query: ADMIN_ORDERS_QUERY,
    variables: { input: queryInput },
  });

  const orders: ReadonlyArray<OrderRow> = useMemo(
    () => data?.adminOrders?.edges?.map((e: { node: OrderRow }) => e.node) ?? [],
    [data],
  );

  const pageInfo = data?.adminOrders?.pageInfo;
  const totalCount = data?.adminOrders?.totalCount ?? 0;

  const columns: ColumnDef<OrderRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'orderNumber',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('orderNumber')} />,
        cell: ({ row }) => (
          <Link
            href={`/${locale}/orders/${row.original.id}`}
            className="font-medium hover:underline"
          >
            #{row.original.orderNumber}
          </Link>
        ),
      },
      {
        id: 'customer',
        header: t('customer'),
        cell: ({ row }) => `${row.original.customerFirstName} ${row.original.customerLastName}`,
      },
      {
        accessorKey: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={tCommon('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'items',
        header: t('items'),
        cell: ({ row }) => row.original.itemCount,
      },
      {
        id: 'total',
        header: t('total'),
        cell: ({ row }) => formatMoney(row.original.totalAmount, row.original.currencyCode),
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
              <DropdownMenuItem asChild>
                <Link href={`/${locale}/orders/${row.original.id}`}>
                  <Eye className="mr-2 h-4 w-4" />
                  {tCommon('view')}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon, locale],
  );

  const { table } = useDataTable({ data: orders as OrderRow[], columns });

  function handleStatusFilterChange(value: string) {
    setFilterStatus(value as OrderStatus | 'ALL');
    setCursor(null);
    setCursorStack([]);
  }

  function handleSearch() {
    setSearchQuery(searchInput.trim());
    setCursor(null);
    setCursorStack([]);
  }

  if (fetching && !data) return <LoadingSkeleton />;

  if (orders.length === 0 && !cursor && filterStatus === 'ALL' && !searchQuery) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={ShoppingCart}
          title={t('noOrders')}
          description={t('noOrdersDescription')}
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
            {totalCount} {t('items')}
          </span>
        )}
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
        <Select value={filterStatus} onValueChange={handleStatusFilterChange}>
          <SelectTrigger className="h-8 w-[150px]">
            <SelectValue placeholder={tCommon('status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon('all')}</SelectItem>
            {ORDER_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {tCommon(STATUS_I18N_KEY[status])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
    </div>
  );
}
