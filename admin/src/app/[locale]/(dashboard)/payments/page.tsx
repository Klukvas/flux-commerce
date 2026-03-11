'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreditCard, Search } from 'lucide-react';
import { toast } from 'sonner';
import { PAYMENT_INTENT_QUERY, REFUND_PAYMENT_MUTATION } from '@/operations/payments';
import { handleMutationResult } from '@/lib/utils/result';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { StatusBadge } from '@/components/shared/status-badge';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface PaymentIntent {
  readonly id: string;
  readonly orderId: string;
  readonly provider: string;
  readonly externalId: string | null;
  readonly status: string;
  readonly amount: number;
  readonly currencyCode: string;
}

// ── Schema ──────────────────────────────────────────────────────────────────

const refundSchema = z.object({
  orderId: z.string().min(1),
  amount: z.coerce.number().int().positive(),
  reason: z.string().max(500).optional().or(z.literal('')),
});

type RefundFormValues = z.infer<typeof refundSchema>;

// ── Page ────────────────────────────────────────────────────────────────────

export default function PaymentsPage() {
  const t = useTranslations('paymentsPage');
  const tCommon = useTranslations('common');

  const [searchInput, setSearchInput] = useState('');
  const [searchedOrderId, setSearchedOrderId] = useState<string | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: PAYMENT_INTENT_QUERY,
    variables: { orderId: searchedOrderId! },
    pause: !searchedOrderId,
  });

  const [{ fetching: refunding }, executeRefund] = useMutation(REFUND_PAYMENT_MUTATION);

  const paymentIntent: PaymentIntent | null = useMemo(() => data?.paymentIntent ?? null, [data]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleLookup = useCallback(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length > 0) {
      setSearchedOrderId(trimmed);
    }
  }, [searchInput]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        handleLookup();
      }
    },
    [handleLookup],
  );

  const handleRefundSubmit = useCallback(
    async (values: RefundFormValues): Promise<boolean> => {
      const input = {
        orderId: values.orderId,
        amount: values.amount,
        reason: values.reason || undefined,
      };

      let result;
      try {
        result = await executeRefund({ input });
      } catch {
        toast.error(tCommon('error'));
        return false;
      }
      if (result.error) {
        toast.error(tCommon('error'));
        return false;
      }
      return handleMutationResult(result.data?.refundPayment, {
        successType: 'RefundPaymentSuccess',
        successMessage: t('refundProcessed'),
        onSuccess: () => {
          setRefundOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeRefund, t, tCommon, reexecuteQuery],
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      {/* Lookup section */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-2">
            <Input
              placeholder={t('lookupPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <Button onClick={handleLookup}>
              <Search className="mr-2 h-4 w-4" />
              {t('lookup')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Empty state */}
      {!searchedOrderId && (
        <EmptyState
          icon={CreditCard}
          title={t('noPayment')}
          description={t('noPaymentDescription')}
        />
      )}

      {/* Loading */}
      {searchedOrderId && fetching && <LoadingSkeleton variant="card" />}

      {/* Not found */}
      {searchedOrderId && !fetching && !paymentIntent && (
        <p className="text-sm text-muted-foreground">{t('paymentNotFound')}</p>
      )}

      {/* Payment details */}
      {searchedOrderId && !fetching && paymentIntent && (
        <PaymentDetailsCard payment={paymentIntent} onRefund={() => setRefundOpen(true)} />
      )}

      {/* Refund dialog */}
      {paymentIntent && (
        <RefundDialog
          open={refundOpen}
          onOpenChange={setRefundOpen}
          orderId={paymentIntent.orderId}
          isLoading={refunding}
          onSubmit={handleRefundSubmit}
        />
      )}
    </div>
  );
}

// ── Payment Details Card ────────────────────────────────────────────────────

function PaymentDetailsCard({
  payment,
  onRefund,
}: {
  readonly payment: PaymentIntent;
  readonly onRefund: () => void;
}) {
  const t = useTranslations('paymentsPage');

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{t('paymentDetails')}</CardTitle>
          <Button variant="outline" size="sm" onClick={onRefund}>
            {t('refund')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2">
          <DetailRow label={t('orderId')} value={payment.orderId} />
          <DetailRow label={t('provider')} value={payment.provider} />
          <DetailRow label={t('externalId')} value={payment.externalId ?? '-'} />
          <div className="space-y-1">
            <span className="text-sm font-medium text-muted-foreground">{t('status')}</span>
            <div>
              <StatusBadge status={payment.status} />
            </div>
          </div>
          <DetailRow label={t('amount')} value={String(payment.amount)} />
          <DetailRow label={t('currencyCode')} value={payment.currencyCode} />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Detail Row ──────────────────────────────────────────────────────────────

function DetailRow({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="space-y-1">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <p className="text-sm">{value}</p>
    </div>
  );
}

// ── Refund Dialog ───────────────────────────────────────────────────────────

function RefundDialog({
  open,
  onOpenChange,
  orderId,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly orderId: string;
  readonly isLoading: boolean;
  readonly onSubmit: (values: RefundFormValues) => Promise<boolean>;
}) {
  const t = useTranslations('paymentsPage');
  const tCommon = useTranslations('common');

  const form = useForm<RefundFormValues>({
    resolver: zodResolver(refundSchema) as Resolver<RefundFormValues>,
    defaultValues: {
      orderId,
      amount: 0,
      reason: '',
    },
    values: {
      orderId,
      amount: 0,
      reason: '',
    },
  });

  const handleSubmit = useCallback(
    async (values: RefundFormValues) => {
      const success = await onSubmit(values);
      if (success) {
        form.reset();
      }
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('refundPayment')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="orderId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('orderId')}</FormLabel>
                  <FormControl>
                    <Input {...field} disabled />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('amount')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('refundReason')}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? '...' : t('refund')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
