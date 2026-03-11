'use client';

import { useState, useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useQuery } from 'urql';
import { ShoppingBag } from 'lucide-react';
import { ORDERS_QUERY } from '@/operations/orders';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MoneyDisplay } from '@/components/shared/money-display';
import { EmptyState } from '@/components/shared/empty-state';
import { CursorPagination } from '@/components/shared/pagination';
import { formatDate } from '@/lib/utils/format-date';

interface OrderNode {
  id: string;
  number: string;
  status: string;
  grandTotal: number;
  currencyCode: string;
  placedAt: string;
  items: Array<{ id: string }>;
}

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'COMPLETED':
    case 'DELIVERED':
      return 'default';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'destructive';
    case 'PROCESSING':
    case 'SHIPPED':
      return 'secondary';
    default:
      return 'outline';
  }
}

const PAGE_SIZE = 10;

export default function OrdersPage() {
  const locale = useLocale();
  const t = useTranslations('account');
  const [after, setAfter] = useState<string | null>(null);

  const [result] = useQuery({
    query: ORDERS_QUERY,
    variables: { first: PAGE_SIZE, after },
  });

  const edges = result.data?.orders?.edges ?? [];
  const orders: OrderNode[] = edges.map((e: { node: OrderNode }) => e.node);
  const pageInfo = result.data?.orders?.pageInfo;

  const handleLoadMore = useCallback(() => {
    if (pageInfo?.endCursor) {
      setAfter(pageInfo.endCursor);
    }
  }, [pageInfo?.endCursor]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('orderHistory')}</h1>

      {result.fetching && orders.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={t('noOrders')}
          description="Start shopping to see your orders here."
          action={{ label: 'Browse Products', href: `/${locale}/catalog` }}
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link key={order.id} href={`/${locale}/account/orders/${order.id}`}>
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="space-y-1">
                    <p className="font-medium">
                      {t('orderNumber', { number: order.number })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t('orderDate', { date: formatDate(order.placedAt) })}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <Badge variant={getStatusVariant(order.status)}>
                      {order.status.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {order.items.length} {t('orderItems').toLowerCase()}
                    </span>
                    <MoneyDisplay
                      amount={order.grandTotal}
                      currency={order.currencyCode}
                    />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}

          <CursorPagination
            hasNextPage={pageInfo?.hasNextPage ?? false}
            isLoading={result.fetching}
            onLoadMore={handleLoadMore}
          />
        </div>
      )}
    </div>
  );
}
