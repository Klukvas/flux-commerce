'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation } from 'urql';
import { z } from 'zod/v4';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2, Package, Truck } from 'lucide-react';
import { toast } from 'sonner';
import {
  RETURN_REQUEST_DETAIL_QUERY,
  RECORD_RETURN_SHIPMENT_MUTATION,
} from '@/operations/returns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { MoneyDisplay } from '@/components/shared/money-display';
import { formatDate, formatDateTime } from '@/lib/utils/format-date';

interface ReturnItem {
  id: string;
  orderItemId: string;
  quantity: number;
  reason: string | null;
  condition: string | null;
  productName: string;
  variantSku: string;
}

interface ReturnShipment {
  carrier: string;
  trackingNumber: string;
  shippedAt: string | null;
  receivedAt: string | null;
}

interface ReturnDetail {
  id: string;
  status: string;
  reason: string | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    number: string;
    currencyCode: string;
  };
  items: ReturnItem[];
  shipment: ReturnShipment | null;
  refundAmount: number | null;
  refundedAt: string | null;
}

const SHIPMENT_ALLOWED_STATUSES = ['APPROVED'];

const shipmentSchema = z.object({
  carrier: z.string().min(1, 'Carrier is required'),
  trackingNumber: z.string().min(1, 'Tracking number is required'),
});

type ShipmentFormValues = z.infer<typeof shipmentSchema>;

function getReturnStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'APPROVED':
    case 'REFUNDED':
      return 'default';
    case 'REJECTED':
      return 'destructive';
    case 'PENDING':
    case 'SHIPPED':
    case 'RECEIVED':
      return 'secondary';
    default:
      return 'outline';
  }
}

export default function ReturnDetailPage() {
  const params = useParams();
  const locale = useLocale();
  const t = useTranslations('account');
  const returnId = params.id as string;

  const [showShipmentForm, setShowShipmentForm] = useState(false);

  const [result, reexecuteQuery] = useQuery({
    query: RETURN_REQUEST_DETAIL_QUERY,
    variables: { id: returnId },
  });

  const [shipmentResult, executeShipment] = useMutation(RECORD_RETURN_SHIPMENT_MUTATION);

  const returnRequest: ReturnDetail | null = result.data?.returnRequest ?? null;

  const form = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      carrier: '',
      trackingNumber: '',
    },
  });

  async function onSubmitShipment(values: ShipmentFormValues) {
    const res = await executeShipment({
      returnRequestId: returnId,
      carrier: values.carrier,
      trackingNumber: values.trackingNumber,
    });

    const data = res.data?.recordReturnShipment;

    if (data?.__typename === 'ReturnRequest') {
      toast.success('Shipment recorded successfully');
      setShowShipmentForm(false);
      form.reset();
      reexecuteQuery({ requestPolicy: 'network-only' });
    } else {
      toast.error(data?.message ?? 'Failed to record shipment');
    }
  }

  if (result.fetching) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!returnRequest) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">Return request not found.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link href={`/${locale}/account/returns`}>Back to Returns</Link>
        </Button>
      </div>
    );
  }

  const canAddShipment =
    SHIPMENT_ALLOWED_STATUSES.includes(returnRequest.status) && !returnRequest.shipment;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/${locale}/account/returns`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{t('returnDetail')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('orderNumber', { number: returnRequest.order.number })} &middot;{' '}
            {formatDate(returnRequest.createdAt)}
          </p>
        </div>
        <Badge variant={getReturnStatusVariant(returnRequest.status)}>
          {returnRequest.status.replace(/_/g, ' ')}
        </Badge>
      </div>

      {/* Return Items */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Return Items
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {returnRequest.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    SKU: {item.variantSku} &middot; Qty: {item.quantity}
                  </p>
                  {item.reason && (
                    <p className="text-xs text-muted-foreground">
                      {t('returnReason')}: {item.reason}
                    </p>
                  )}
                </div>
                {item.condition && (
                  <Badge variant="outline">{item.condition}</Badge>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Admin Notes */}
      {returnRequest.adminNotes && (
        <Card>
          <CardHeader>
            <CardTitle>Admin Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{returnRequest.adminNotes}</p>
          </CardContent>
        </Card>
      )}

      {/* Refund Info */}
      {returnRequest.refundAmount != null && (
        <Card>
          <CardHeader>
            <CardTitle>Refund</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Refund Amount</span>
              <MoneyDisplay
                amount={returnRequest.refundAmount}
                currency={returnRequest.order.currencyCode}
              />
            </div>
            {returnRequest.refundedAt && (
              <p className="mt-2 text-xs text-muted-foreground">
                Refunded on {formatDateTime(returnRequest.refundedAt)}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Shipment Info */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            {t('trackReturn')}
          </CardTitle>
          {canAddShipment && !showShipmentForm && (
            <Button size="sm" onClick={() => setShowShipmentForm(true)}>
              Add Tracking
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {returnRequest.shipment ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Carrier</span>
                <span>{returnRequest.shipment.carrier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tracking Number</span>
                <span className="font-mono">{returnRequest.shipment.trackingNumber}</span>
              </div>
              {returnRequest.shipment.shippedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipped</span>
                  <span>{formatDateTime(returnRequest.shipment.shippedAt)}</span>
                </div>
              )}
              {returnRequest.shipment.receivedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Received</span>
                  <span>{formatDateTime(returnRequest.shipment.receivedAt)}</span>
                </div>
              )}
            </div>
          ) : showShipmentForm ? (
            <>
              <Separator className="mb-4" />
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmitShipment)}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="carrier"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Carrier</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. UPS, FedEx, DHL" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="trackingNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tracking Number</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter tracking number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-2">
                    <Button type="submit" disabled={shipmentResult.fetching}>
                      {shipmentResult.fetching ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Submit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowShipmentForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </Form>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No shipment recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
