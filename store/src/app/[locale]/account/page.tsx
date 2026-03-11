'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useQuery } from 'urql';
import { ShoppingBag, MapPin, Settings, RotateCcw, Package } from 'lucide-react';
import { useAuth } from '@/lib/auth/use-auth';
import { ORDERS_QUERY } from '@/operations/orders';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoneyDisplay } from '@/components/shared/money-display';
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

export default function AccountDashboardPage() {
  const locale = useLocale();
  const t = useTranslations('account');
  const { customer } = useAuth();

  const [ordersResult] = useQuery({
    query: ORDERS_QUERY,
    variables: { first: 5 },
  });

  const orders: OrderNode[] =
    ordersResult.data?.orders?.edges?.map(
      (e: { node: OrderNode }) => e.node,
    ) ?? [];

  const quickLinks = [
    { href: `/${locale}/account/orders`, icon: ShoppingBag, label: t('orderHistory') },
    { href: `/${locale}/account/returns`, icon: RotateCcw, label: t('returns') },
    { href: `/${locale}/account/addresses`, icon: MapPin, label: t('addresses') },
    { href: `/${locale}/account/settings`, icon: Settings, label: t('settings') },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">
          {t('welcome', { name: customer?.firstName ?? '' })}
        </h1>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {quickLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Card key={link.href} className="transition-shadow hover:shadow-md">
              <Link href={link.href} className="block p-4 text-center">
                <Icon className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                <p className="text-sm font-medium">{link.label}</p>
              </Link>
            </Card>
          );
        })}
      </div>

      {/* Recent Orders */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t('recentOrders')}</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/${locale}/account/orders`}>{t('orderHistory')}</Link>
          </Button>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          {ordersResult.fetching ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <Package className="mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t('noOrders')}</p>
              <Button variant="outline" size="sm" className="mt-4" asChild>
                <Link href={`/${locale}/catalog`}>Browse Products</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/${locale}/account/orders/${order.id}`}
                  className="flex items-center justify-between rounded-md border p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      {t('orderNumber', { number: order.number })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(order.placedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={getStatusVariant(order.status)}>
                      {order.status.replace(/_/g, ' ')}
                    </Badge>
                    <MoneyDisplay
                      amount={order.grandTotal}
                      currency={order.currencyCode}
                      className="text-sm"
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
