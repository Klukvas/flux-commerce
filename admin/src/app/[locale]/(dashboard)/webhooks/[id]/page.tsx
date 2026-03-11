'use client';

import { useMemo, useState, useCallback, use } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft, Key, RefreshCw, Copy, ChevronDown, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  WEBHOOK_SUBSCRIPTION_QUERY,
  WEBHOOK_DELIVERIES_QUERY,
  ROTATE_WEBHOOK_SECRET_MUTATION,
} from '@/operations/webhooks';
import { handleMutationResult } from '@/lib/utils/result';
import { formatDateTime } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/shared/status-badge';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface WebhookSubscription {
  readonly id: string;
  readonly url: string;
  readonly eventTypes: ReadonlyArray<string>;
  readonly isActive: boolean;
  readonly description: string | null;
  readonly headers: unknown;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface WebhookDelivery {
  readonly id: string;
  readonly webhookSubscriptionId: string;
  readonly eventOutboxId: string;
  readonly status: string;
  readonly httpStatusCode: number | null;
  readonly requestBody: unknown;
  readonly responseBody: string | null;
  readonly attempts: number;
  readonly nextRetryAt: string | null;
  readonly lastError: string | null;
  readonly createdAt: string;
}

const DELIVERY_STATUS_VARIANT_MAP: Record<string, string> = {
  PENDING: 'PENDING',
  SENDING: 'PENDING',
  SUCCEEDED: 'CONFIRMED',
  FAILED: 'FAILED',
  DEAD: 'FAILED',
};

export default function WebhookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('webhooksPage');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [rotateOpen, setRotateOpen] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [expandedDelivery, setExpandedDelivery] = useState<string | null>(null);

  const [{ data: subData, fetching: fetchingSub }] = useQuery({
    query: WEBHOOK_SUBSCRIPTION_QUERY,
    variables: { id },
  });

  const [{ data: delData, fetching: fetchingDel }] = useQuery({
    query: WEBHOOK_DELIVERIES_QUERY,
    variables: { subscriptionId: id },
  });

  const [{ fetching: rotating }, executeRotate] = useMutation(ROTATE_WEBHOOK_SECRET_MUTATION);

  const subscription: WebhookSubscription | undefined = subData?.webhookSubscription;

  const deliveries: ReadonlyArray<WebhookDelivery> = useMemo(
    () => delData?.webhookDeliveries ?? [],
    [delData],
  );

  const toggleDelivery = useCallback((deliveryId: string) => {
    setExpandedDelivery((prev) => (prev === deliveryId ? null : deliveryId));
  }, []);

  const handleRotateSecret = useCallback(async () => {
    let result;
    try {
      result = await executeRotate({ id });
    } catch {
      toast.error(tCommon('error'));
      return;
    }
    if (result.error) {
      toast.error(tCommon('error'));
      return;
    }
    handleMutationResult(result.data?.rotateWebhookSecret, {
      successType: 'RotateSecretSuccess',
      successMessage: t('secretRotated'),
      onSuccess: (data: Record<string, unknown>) => {
        setRotateOpen(false);
        const secret = data.secret as string | undefined;
        if (secret) {
          setNewSecret(secret);
        }
      },
    });
  }, [executeRotate, id, t]);

  const handleCopySecret = useCallback(async () => {
    if (!newSecret) return;
    await navigator.clipboard.writeText(newSecret);
  }, [newSecret]);

  if (fetchingSub || fetchingDel) return <LoadingSkeleton variant="form" rows={8} />;

  if (!subscription) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild>
          <Link href={`/${locale}/webhooks`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {tCommon('back')}
          </Link>
        </Button>
        <p className="text-muted-foreground">{tCommon('noData')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/${locale}/webhooks`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {tCommon('back')}
            </Link>
          </Button>
          <h1 className="text-2xl font-bold">{t('webhookDetail')}</h1>
        </div>
        <Button variant="outline" onClick={() => setRotateOpen(true)}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t('rotateSecret')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('subscriptionDetails')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t('url')}</p>
              <p className="text-sm break-all">{subscription.url}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t('isActive')}</p>
              <StatusBadge
                status={subscription.isActive ? 'ACTIVE' : 'INACTIVE'}
                label={subscription.isActive ? tCommon('yes') : tCommon('no')}
              />
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t('eventTypes')}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {subscription.eventTypes.map((eventType) => (
                <Badge key={eventType} variant="outline">
                  {eventType}
                </Badge>
              ))}
            </div>
          </div>
          {subscription.description && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t('description')}</p>
              <p className="text-sm">{subscription.description}</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{tCommon('created')}</p>
              <p className="text-sm">{formatDateTime(subscription.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">{tCommon('updated')}</p>
              <p className="text-sm">{formatDateTime(subscription.updatedAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('deliveries')}</CardTitle>
        </CardHeader>
        <CardContent>
          {deliveries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noDeliveries')}</p>
          ) : (
            <div className="space-y-2">
              {deliveries.map((delivery) => {
                const isExpanded = expandedDelivery === delivery.id;
                const mappedStatus =
                  DELIVERY_STATUS_VARIANT_MAP[delivery.status] ?? delivery.status;

                return (
                  <div key={delivery.id} className="rounded-md border">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between p-4 text-left hover:bg-muted/50"
                      onClick={() => toggleDelivery(delivery.id)}
                    >
                      <div className="flex items-center gap-4">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                        <StatusBadge status={mappedStatus} label={delivery.status} />
                        {delivery.httpStatusCode !== null && (
                          <span className="text-sm font-mono">{delivery.httpStatusCode}</span>
                        )}
                        <span className="text-sm text-muted-foreground">
                          {t('attemptsCount', { count: delivery.attempts })}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {formatDateTime(delivery.createdAt)}
                      </span>
                    </button>
                    {delivery.lastError && !isExpanded && (
                      <div className="border-t px-4 py-2">
                        <p className="text-sm text-destructive truncate">{delivery.lastError}</p>
                      </div>
                    )}
                    {isExpanded && (
                      <div className="border-t p-4 space-y-4">
                        {delivery.lastError && (
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">
                              {t('lastError')}
                            </p>
                            <p className="text-sm text-destructive">{delivery.lastError}</p>
                          </div>
                        )}
                        {delivery.nextRetryAt && (
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">
                              {t('nextRetry')}
                            </p>
                            <p className="text-sm">{formatDateTime(delivery.nextRetryAt)}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">
                            {t('requestBody')}
                          </p>
                          <pre className="mt-1 rounded-md bg-muted p-3 text-xs overflow-auto max-h-[300px]">
                            {JSON.stringify(delivery.requestBody, null, 2)}
                          </pre>
                        </div>
                        {delivery.responseBody && (
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">
                              {t('responseBody')}
                            </p>
                            <pre className="mt-1 rounded-md bg-muted p-3 text-xs overflow-auto max-h-[300px]">
                              {delivery.responseBody}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={rotateOpen}
        onOpenChange={setRotateOpen}
        title={t('rotateSecret')}
        description={t('rotateSecretDescription')}
        variant="destructive"
        loading={rotating}
        onConfirm={handleRotateSecret}
      />

      <Dialog open={!!newSecret} onOpenChange={(open) => !open && setNewSecret(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <Key className="mr-2 inline h-4 w-4" />
              {t('secretTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-md bg-muted p-4">
              <code className="text-sm break-all">{newSecret}</code>
            </div>
            <p className="text-sm text-destructive font-medium">{t('secretWarning')}</p>
            <div className="flex justify-end">
              <Button variant="outline" onClick={handleCopySecret}>
                <Copy className="mr-2 h-4 w-4" />
                {t('copySecret')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
