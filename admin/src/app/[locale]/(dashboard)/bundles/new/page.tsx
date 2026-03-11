'use client';

import { useRouter } from 'next/navigation';
import { useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CREATE_BUNDLE_MUTATION } from '@/operations/bundles';
import {
  BundleForm,
  type BundleFormValues,
  type BundleVariantItem,
  type BundlePriceItem,
} from '@/components/forms/bundle-form';
import { handleMutationResult } from '@/lib/utils/result';

export default function NewBundlePage() {
  const t = useTranslations('bundles');
  const router = useRouter();
  const locale = useLocale();

  const [{ fetching }, executeCreate] = useMutation(CREATE_BUNDLE_MUTATION);

  async function handleSubmit(
    values: BundleFormValues,
    items: readonly BundleVariantItem[],
    prices: readonly BundlePriceItem[],
  ) {
    const result = await executeCreate({
      input: {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        prices: prices.map((p) => ({ currencyCode: p.currencyCode, amount: p.amount })),
      },
    });

    handleMutationResult(result.data?.createBundle, {
      successType: 'CreateBundleSuccess',
      successMessage: t('bundleCreated'),
      onSuccess: (data: { bundle?: { id: string } }) => {
        const id = data.bundle?.id;
        router.push(`/${locale}/bundles${id ? `/${id}` : ''}`);
      },
    });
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
      <h1 className="text-2xl font-bold">{t('newBundle')}</h1>
      <BundleForm onSubmit={handleSubmit} isLoading={fetching} />
    </div>
  );
}
