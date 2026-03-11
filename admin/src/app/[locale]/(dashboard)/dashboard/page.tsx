'use client';

import { useMemo } from 'react';
import { useQuery } from 'urql';
import { useTranslations } from 'next-intl';
import {
  Package,
  ShoppingCart,
  Coins,
} from 'lucide-react';
import {
  DASHBOARD_PRODUCTS_QUERY,
  DASHBOARD_ORDERS_QUERY,
  DASHBOARD_CURRENCIES_QUERY,
} from '@/operations/dashboard';
import { formatDate } from '@/lib/utils/format-date';
import { formatMoney } from '@/lib/utils/format-money';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/shared/status-badge';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface RecentOrder {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly totalAmount: number;
  readonly currencyCode: string;
  readonly createdAt: string;
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const t = useTranslations('dashboard');
  const tCommon = useTranslations('common');

  const [{ data: productsData, fetching: fetchingProducts }] = useQuery({
    query: DASHBOARD_PRODUCTS_QUERY,
  });

  const [{ data: ordersData, fetching: fetchingOrders }] = useQuery({
    query: DASHBOARD_ORDERS_QUERY,
  });

  const [{ data: currenciesData, fetching: fetchingCurrencies }] = useQuery({
    query: DASHBOARD_CURRENCIES_QUERY,
  });

  const totalProducts = productsData?.products?.totalCount ?? 0;
  const totalOrders = ordersData?.adminOrders?.totalCount ?? 0;
  const activeCurrencies = currenciesData?.currencies?.length ?? 0;

  const recentOrders: ReadonlyArray<RecentOrder> = useMemo(
    () =>
      (ordersData?.adminOrders?.edges ?? []).map(
        (edge: { readonly node: RecentOrder }) => edge.node,
      ),
    [ordersData],
  );

  const cards = useMemo(
    () => [
      {
        title: t('totalProducts'),
        value: totalProducts.toLocaleString(),
        icon: Package,
      },
      {
        title: t('totalOrders'),
        value: totalOrders.toLocaleString(),
        icon: ShoppingCart,
      },
      {
        title: t('totalCurrencies'),
        value: activeCurrencies.toLocaleString(),
        icon: Coins,
      },
    ],
    [t, totalProducts, totalOrders, activeCurrencies],
  );

  const isLoading = fetchingProducts || fetchingOrders || fetchingCurrencies;

  if (isLoading) return <LoadingSkeleton variant="card" />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {card.title}
              </CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {recentOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('recentOrders')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('orderNumber')}</TableHead>
                  <TableHead>{tCommon('status')}</TableHead>
                  <TableHead>{t('total')}</TableHead>
                  <TableHead>{tCommon('created')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono">{order.orderNumber}</TableCell>
                    <TableCell>
                      <StatusBadge status={order.status} />
                    </TableCell>
                    <TableCell>
                      {formatMoney(order.totalAmount, order.currencyCode)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(order.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
