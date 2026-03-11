'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useQuery, useMutation } from 'urql';
import { ArrowLeft, ExternalLink, Loader2, Package, Truck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_DETAIL_QUERY, CANCEL_ORDER_MUTATION } from '@/operations/orders';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { MoneyDisplay } from '@/components/shared/money-display';
import { formatDate, formatDateTime } from '@/lib/utils/format-date';

interface Address {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  countryCode: string;
  phone: string | null;
}

interface OrderItem {
  id: string;
  productName: string;
  variantSku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  productId: string;
  variantId: string;
}

interface Fulfillment {
  id: string;
  status: string;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  items: Array<{ orderItemId: string; quantity: number }>;
}

interface StatusHistoryEntry {
  status: string;
  note: string | null;
  createdAt: string;
}

interface OrderDetail {
  id: string;
  number: string;
  status: string;
  email: string;
  currencyCode: string;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  placedAt: string;
  shippingAddress: Address | null;
  billingAddress: Address | null;
  items: OrderItem[];
  fulfillments: Fulfillment[];
  statusHistory: StatusHistoryEntry[];
}

const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING'];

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

function AddressBlock({ address, title }: { address: Address; title: string }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h3>
      <p className="text-sm">
        {address.firstName} {address.lastName}
      </p>
      <p className="text-sm">{address.addressLine1}</p>
      {address.addressLine2 && <p className="text-sm">{address.addressLine2}</p>}
      <p className="text-sm">
        {address.city}, {address.state ? `${address.state}, ` : ''}
        {address.postalCode}
      </p>
      <p className="text-sm">{address.countryCode}</p>
      {address.phone && <p className="mt-1 text-sm text-muted-foreground">{address.phone}</p>}
    </div>
  );
}

export default function OrderDetailPage() {
  const params = useParams();
  const locale = useLocale();
  const t = useTranslations('account');
  const orderId = params.id as string;

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [result, reexecuteQuery] = useQuery({
    query: ORDER_DETAIL_QUERY,
    variables: { id: orderId },
  });

  const [cancelResult, executeCancel] = useMutation(CANCEL_ORDER_MUTATION);

  const order: OrderDetail | null = result.data?.order ?? null;

  async function handleCancel() {
    const res = await executeCancel({
      orderId,
      reason: cancelReason || undefined,
    });

    const data = res.data?.cancelOrder;

    if (data?.__typename === 'Order') {
      toast.success('Order cancelled successfully');
      setCancelDialogOpen(false);
      reexecuteQuery({ requestPolicy: 'network-only' });
    } else {
      toast.error(data?.message ?? 'Failed to cancel order');
    }
  }

  if (result.fetching) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">Order not found.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link href={`/${locale}/account/orders`}>Back to Orders</Link>
        </Button>
      </div>
    );
  }

  const canCancel = CANCELLABLE_STATUSES.includes(order.status);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/${locale}/account/orders`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {t('orderNumber', { number: order.number })}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('orderDate', { date: formatDate(order.placedAt) })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={getStatusVariant(order.status)}>
            {order.status.replace(/_/g, ' ')}
          </Badge>
          {canCancel && (
            <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <XCircle className="mr-2 h-4 w-4" />
                  {t('cancelOrder')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('cancelOrder')}</DialogTitle>
                  <DialogDescription>{t('cancelConfirm')}</DialogDescription>
                </DialogHeader>
                <textarea
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                  placeholder="Reason (optional)"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setCancelDialogOpen(false)}
                  >
                    Keep Order
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleCancel}
                    disabled={cancelResult.fetching}
                  >
                    {cancelResult.fetching ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    {t('cancelOrder')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href={`/${locale}/account/returns?orderId=${order.id}`}>
              {t('createReturn')}
            </Link>
          </Button>
        </div>
      </div>

      {/* Items */}
      <Card>
        <CardHeader>
          <CardTitle>{t('orderItems')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Product</th>
                  <th className="pb-3 font-medium">SKU</th>
                  <th className="pb-3 text-center font-medium">Qty</th>
                  <th className="pb-3 text-right font-medium">Price</th>
                  <th className="pb-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="py-3 font-medium">{item.productName}</td>
                    <td className="py-3 text-muted-foreground">{item.variantSku}</td>
                    <td className="py-3 text-center">{item.quantity}</td>
                    <td className="py-3 text-right">
                      <MoneyDisplay amount={item.unitPrice} currency={order.currencyCode} />
                    </td>
                    <td className="py-3 text-right">
                      <MoneyDisplay amount={item.lineTotal} currency={order.currencyCode} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Separator className="my-4" />

          <div className="ml-auto max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <MoneyDisplay amount={order.subtotal} currency={order.currencyCode} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping</span>
              <MoneyDisplay amount={order.shippingTotal} currency={order.currencyCode} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <MoneyDisplay amount={order.taxTotal} currency={order.currencyCode} />
            </div>
            {order.discountTotal > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span className="text-destructive">
                  -<MoneyDisplay amount={order.discountTotal} currency={order.currencyCode} />
                </span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <MoneyDisplay amount={order.grandTotal} currency={order.currencyCode} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Addresses */}
      <div className="grid gap-6 md:grid-cols-2">
        {order.shippingAddress && (
          <Card>
            <CardContent className="pt-6">
              <AddressBlock address={order.shippingAddress} title="Shipping Address" />
            </CardContent>
          </Card>
        )}
        {order.billingAddress && (
          <Card>
            <CardContent className="pt-6">
              <AddressBlock address={order.billingAddress} title="Billing Address" />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Fulfillments */}
      {order.fulfillments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Fulfillments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {order.fulfillments.map((fulfillment) => (
                <div key={fulfillment.id} className="rounded-md border p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={getStatusVariant(fulfillment.status)}>
                      {fulfillment.status.replace(/_/g, ' ')}
                    </Badge>
                    {fulfillment.trackingUrl && (
                      <a
                        href={fulfillment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        {t('trackOrder')}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {fulfillment.carrier && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {fulfillment.carrier}
                      {fulfillment.trackingNumber ? ` — ${fulfillment.trackingNumber}` : ''}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fulfillment.items.length} item(s)
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status History Timeline */}
      {order.statusHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Status History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative space-y-0">
              {order.statusHistory.map((entry, index) => (
                <div key={index} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < order.statusHistory.length - 1 && (
                    <div className="absolute left-[7px] top-4 h-full w-px bg-border" />
                  )}
                  <div className="relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-primary bg-background" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusVariant(entry.status)} className="text-xs">
                        {entry.status.replace(/_/g, ' ')}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="mt-1 text-sm text-muted-foreground">{entry.note}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
