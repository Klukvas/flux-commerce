'use client';

import { use, useEffect, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { StatusBadge } from '@/components/shared/status-badge';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import {
  BUNDLE_QUERY,
  UPDATE_BUNDLE_MUTATION,
  PUBLISH_BUNDLE_MUTATION,
  ARCHIVE_BUNDLE_MUTATION,
} from '@/operations/bundles';
import {
  BundleForm,
  type BundleFormValues,
  type BundleVariantItem,
  type BundlePriceItem,
} from '@/components/forms/bundle-form';
import { handleMutationResult } from '@/lib/utils/result';

export default function EditBundlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('bundles');
  const router = useRouter();
  const locale = useLocale();

  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  const [{ data, fetching }, reexecute] = useQuery({
    query: BUNDLE_QUERY,
    variables: { id },
  });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_BUNDLE_MUTATION);
  const [{ fetching: publishing }, executePublish] = useMutation(PUBLISH_BUNDLE_MUTATION);
  const [{ fetching: archiving }, executeArchive] = useMutation(ARCHIVE_BUNDLE_MUTATION);

  const bundle = data?.bundle;

  useEffect(() => {
    if (!fetching && !bundle) {
      router.push(`/${locale}/bundles`);
    }
  }, [fetching, bundle, router, locale]);

  if (fetching) return <LoadingSkeleton />;
  if (!bundle) return null;

  const initialItems: BundleVariantItem[] = (bundle.items ?? []).map(
    (item: {
      variant: { id: string; name: string; sku: string; product: { name: string } };
      quantity: number;
    }) => ({
      variantId: item.variant.id,
      variantName: item.variant.name,
      sku: item.variant.sku,
      productName: item.variant.product?.name ?? '',
      quantity: item.quantity,
    }),
  );

  const initialPrices: BundlePriceItem[] = (bundle.prices ?? []).map(
    (p: { currencyCode: string; amount: number }) => ({
      currencyCode: p.currencyCode,
      amount: p.amount,
    }),
  );

  async function handleSubmit(
    values: BundleFormValues,
    items: readonly BundleVariantItem[],
    prices: readonly BundlePriceItem[],
  ) {
    const result = await executeUpdate({
      id,
      input: {
        name: values.name,
        description: values.description || undefined,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        prices: prices.map((p) => ({ currencyCode: p.currencyCode, amount: p.amount })),
      },
    });

    handleMutationResult(result.data?.updateBundle, {
      successType: 'UpdateBundleSuccess',
      successMessage: t('bundleUpdated'),
      onSuccess: () => {
        reexecute({ requestPolicy: 'network-only' });
      },
    });
  }

  async function handlePublish() {
    const result = await executePublish({ id });
    const payload = result.data?.publishBundle;
    if (payload?.__typename === 'UpdateBundleSuccess') {
      toast.success(t('bundlePublished'));
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? t('publishFailed'));
    }
  }

  async function handleArchive() {
    const result = await executeArchive({ id });
    const payload = result.data?.archiveBundle;
    if (payload?.__typename === 'UpdateBundleSuccess') {
      toast.success(t('bundleArchived'));
      setArchiveConfirmOpen(false);
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? t('archiveFailed'));
      setArchiveConfirmOpen(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/bundles`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('title')}
          </Link>
        </Button>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{bundle.name}</h1>
          <StatusBadge status={bundle.status} />
        </div>
        <div className="flex gap-2">
          {bundle.status === 'DRAFT' &&
            (() => {
              const hasItems = initialItems.length > 0;
              const hasPrices = initialPrices.length > 0;
              const canPublish = hasItems && hasPrices;
              return (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={canPublish ? undefined : 0}>
                        <Button
                          onClick={handlePublish}
                          disabled={publishing || !canPublish}
                          size="sm"
                        >
                          {t('publish')}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canPublish && (
                      <TooltipContent>
                        <p>{t('publishBlockedTooltip')}</p>
                        <ul className="mt-1 list-disc pl-4 text-xs">
                          {!hasItems && <li>{t('noItems')}</li>}
                          {!hasPrices && <li>{t('noPrices')}</li>}
                        </ul>
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              );
            })()}
          {bundle.status === 'ACTIVE' && (
            <Button
              variant="outline"
              onClick={() => setArchiveConfirmOpen(true)}
              disabled={archiving}
              size="sm"
            >
              {t('archive')}
            </Button>
          )}
        </div>
      </div>

      <BundleForm
        defaultValues={{
          name: bundle.name,
          slug: bundle.slug,
          description: bundle.description ?? '',
        }}
        initialItems={initialItems}
        initialPrices={initialPrices}
        onSubmit={handleSubmit}
        isLoading={updating}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={t('archiveBundle')}
        description={t('archiveBundleDescription')}
        loading={archiving}
        onConfirm={handleArchive}
      />
    </div>
  );
}
