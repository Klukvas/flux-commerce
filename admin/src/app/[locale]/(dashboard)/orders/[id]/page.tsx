'use client';

import { useState, use } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft, Ban } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { StatusBadge } from '@/components/shared/status-badge';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { formatDate } from '@/lib/utils/format-date';
import { formatMoney } from '@/lib/utils/format-money';
import { handleMutationResult } from '@/lib/utils/result';
import { ADMIN_ORDER_QUERY, CANCEL_ORDER_MUTATION } from '@/operations/orders';

interface Address {
  readonly line1: string;
  readonly line2?: string;
  readonly city: string;
  readonly state?: string;
  readonly postalCode: string;
  readonly country: string;
}

interface OrderItem {
  readonly id: string;
  readonly productName: string;
  readonly variantName?: string;
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly totalPrice: number;
  readonly currencyCode: string;
}

interface Order {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly totalAmount: number;
  readonly subtotalAmount: number;
  readonly taxAmount: number;
  readonly shippingAmount: number;
  readonly discountAmount: number;
  readonly currencyCode: string;
  readonly customerEmail: string;
  readonly customerFirstName: string;
  readonly customerLastName: string;
  readonly shippingAddress: Address | null;
  readonly billingAddress: Address | null;
  readonly items: ReadonlyArray<OrderItem>;
  readonly notes?: string;
  readonly cancelReason?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const NON_CANCELLABLE_STATUSES = ['CANCELLED', 'FULFILLED'] as const;

function formatAddress(addr: Address | null): string {
  if (!addr) return '\u2014';
  const parts = [
    addr.line1,
    addr.line2,
    `${addr.city}${addr.state ? ', ' + addr.state : ''} ${addr.postalCode}`,
    addr.country,
  ].filter(Boolean);
  return parts.join('\n');
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('orders');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: ADMIN_ORDER_QUERY,
    variables: { id },
  });

  const [{ fetching: cancelling }, executeCancelOrder] = useMutation(CANCEL_ORDER_MUTATION);

  const order: Order | undefined = data?.adminOrder;

  const canCancel =
    order != null &&
    !NON_CANCELLABLE_STATUSES.includes(order.status as (typeof NON_CANCELLABLE_STATUSES)[number]);

  async function handleCancelOrder() {
    if (!order) return;

    const input = {
      orderId: order.id,
      ...(cancelReason.trim() ? { reason: cancelReason.trim() } : {}),
    };

    const result = await executeCancelOrder({ input });
    handleMutationResult(result.data?.cancelOrder, {
      successType: 'CancelOrderSuccess',
      successMessage: t('orderCancelled'),
      onSuccess: () => {
        setCancelDialogOpen(false);
        setCancelReason('');
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
  }

  if (fetching) return <LoadingSkeleton variant="form" rows={8} />;

  if (!order) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild>
          <Link href={`/${locale}/orders`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {tCommon('back')}
          </Link>
        </Button>
        <p className="text-muted-foreground">{tCommon('noData')}</p>
      </div>
    );
  }

  const currency = order.currencyCode;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/${locale}/orders`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {tCommon('back')}
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">
              {t('orderNumber')}
              {order.orderNumber}
            </h1>
            <StatusBadge status={order.status} />
          </div>
        </div>
        {canCancel && (
          <Button variant="destructive" onClick={() => setCancelDialogOpen(true)}>
            <Ban className="mr-2 h-4 w-4" />
            {t('cancelOrder')}
          </Button>
        )}
      </div>

      <div className="text-sm text-muted-foreground">
        {formatDate(order.createdAt)}
        {order.updatedAt !== order.createdAt && (
          <>
            {' '}
            &middot; {tCommon('updated')} {formatDate(order.updatedAt)}
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <OrderItemsCard
            items={order.items}
            subtotal={order.subtotalAmount}
            tax={order.taxAmount}
            shipping={order.shippingAmount}
            discount={order.discountAmount}
            total={order.totalAmount}
            currency={currency}
            title={t('orderItems')}
            labels={{
              product: t('product'),
              variant: t('variant'),
              sku: t('sku'),
              qty: t('qty'),
              unitPrice: t('unitPrice'),
              total: t('total'),
              subtotal: t('subtotal'),
              tax: t('tax'),
              shipping: t('shipping'),
              discount: t('discount'),
            }}
          />

          {order.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{tCommon('notes')}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{order.notes}</p>
              </CardContent>
            </Card>
          )}

          {order.cancelReason && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('cancelReason')}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{order.cancelReason}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('customer')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">
                {order.customerFirstName} {order.customerLastName}
              </p>
              <p className="text-muted-foreground">{order.customerEmail}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('shippingAddress')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line">{formatAddress(order.shippingAddress)}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('billingAddress')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line">{formatAddress(order.billingAddress)}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cancelOrder')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t('cancelOrderDescription')}</p>
          <Textarea
            placeholder={t('cancelReason')}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={cancelling}
            >
              {tCommon('cancel')}
            </Button>
            <Button variant="destructive" onClick={handleCancelOrder} disabled={cancelling}>
              {cancelling ? '...' : t('cancelOrder')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface OrderItemLabels {
  readonly product: string;
  readonly variant: string;
  readonly sku: string;
  readonly qty: string;
  readonly unitPrice: string;
  readonly total: string;
  readonly subtotal: string;
  readonly tax: string;
  readonly shipping: string;
  readonly discount: string;
}

function OrderItemsCard({
  items,
  subtotal,
  tax,
  shipping,
  discount,
  total,
  currency,
  title,
  labels,
}: {
  readonly items: ReadonlyArray<OrderItem>;
  readonly subtotal: number;
  readonly tax: number;
  readonly shipping: number;
  readonly discount: number;
  readonly total: number;
  readonly currency: string;
  readonly title: string;
  readonly labels: OrderItemLabels;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{labels.product}</TableHead>
              <TableHead>{labels.variant}</TableHead>
              <TableHead>{labels.sku}</TableHead>
              <TableHead className="text-right">{labels.qty}</TableHead>
              <TableHead className="text-right">{labels.unitPrice}</TableHead>
              <TableHead className="text-right">{labels.total}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.productName}</TableCell>
                <TableCell>{item.variantName ?? '\u2014'}</TableCell>
                <TableCell className="text-muted-foreground">{item.sku}</TableCell>
                <TableCell className="text-right">{item.quantity}</TableCell>
                <TableCell className="text-right">
                  {formatMoney(item.unitPrice, item.currencyCode)}
                </TableCell>
                <TableCell className="text-right">
                  {formatMoney(item.totalPrice, item.currencyCode)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="border-t px-6 py-4">
          <div className="space-y-2">
            <SummaryLine label={labels.subtotal} amount={subtotal} currency={currency} />
            <SummaryLine label={labels.tax} amount={tax} currency={currency} />
            <SummaryLine label={labels.shipping} amount={shipping} currency={currency} />
            {discount > 0 && (
              <SummaryLine label={labels.discount} amount={-discount} currency={currency} />
            )}
            <Separator />
            <div className="flex justify-between pt-1 font-semibold">
              <span>{labels.total}</span>
              <span>{formatMoney(total, currency)}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryLine({
  label,
  amount,
  currency,
}: {
  readonly label: string;
  readonly amount: number;
  readonly currency: string;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span>{formatMoney(amount, currency)}</span>
    </div>
  );
}
