'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AlertCircle, ArrowLeftRight, X } from 'lucide-react';
import { useQuery } from 'urql';
import { useCompare } from '@/lib/compare/use-compare';
import { PRODUCTS_QUERY } from '@/operations/products';
import { EmptyState } from '@/components/shared/empty-state';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import { MoneyDisplay } from '@/components/shared/money-display';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import Link from 'next/link';
import { resolveMediaUrl } from '@/lib/utils/storage';

interface CompareProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly media: Array<{ url: string; altText: string | null; position: number }>;
  readonly variants: Array<{
    stockStatus: string;
    prices: Array<{ amount: number; currencyCode: string }>;
  }>;
  readonly attributes?: Array<{
    definitionName: string;
    definitionSlug: string;
    values: string[];
  }>;
}

export default function ComparePage() {
  const locale = useLocale();
  const t = useTranslations('compare');
  const tCommon = useTranslations('common');
  const { productIds, remove, clear } = useCompare();

  const [result] = useQuery({
    query: PRODUCTS_QUERY,
    variables: { first: productIds.length, status: 'ACTIVE' },
    pause: productIds.length === 0,
  });

  const allProducts: CompareProduct[] =
    result.data?.products?.edges?.map((e: { node: CompareProduct }) => e.node) ?? [];

  const compareProducts = allProducts.filter((p) => productIds.includes(p.id));

  if (productIds.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
        <EmptyState
          icon={ArrowLeftRight}
          title={t('empty')}
          description={t('emptyMessage')}
          action={{ label: tCommon('browseProducts'), href: `/${locale}/catalog` }}
        />
      </div>
    );
  }

  if (result.fetching) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
        <ProductGridSkeleton count={productIds.length} />
      </div>
    );
  }

  if (result.error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
        <EmptyState
          icon={AlertCircle}
          title={tCommon('error')}
          description={result.error.message}
        />
      </div>
    );
  }

  // Collect all unique attribute names
  const allAttributes = new Map<string, string>();
  for (const product of compareProducts) {
    if (product.attributes) {
      for (const attr of product.attributes) {
        allAttributes.set(attr.definitionSlug, attr.definitionName);
      }
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button variant="outline" size="sm" onClick={clear}>
          {t('clearAll')}
        </Button>
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead>
            <tr>
              <th className="w-32 p-4 text-left text-sm font-medium text-muted-foreground" />
              {compareProducts.map((product) => (
                <th key={product.id} className="p-4 text-left">
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute -right-2 -top-2 h-6 w-6"
                      onClick={() => remove(product.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <Link href={`/${locale}/products/${product.slug}`}>
                      <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-muted">
                        {product.media?.[0] && (
                          <Image
                            src={resolveMediaUrl(product.media[0].url)}
                            alt={product.name}
                            fill
                            className="object-cover"
                          />
                        )}
                      </div>
                      <p className="text-sm font-medium hover:underline">{product.name}</p>
                    </Link>
                    {product.variants?.[0]?.prices?.[0] && (
                      <MoneyDisplay
                        amount={product.variants[0].prices[0].amount}
                        currency={product.variants[0].prices[0].currencyCode}
                        className="mt-1 text-sm"
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Stock status row */}
            <tr className="border-t">
              <td className="p-4 text-sm font-medium text-muted-foreground">{tCommon('status')}</td>
              {compareProducts.map((product) => {
                const status = product.variants?.[0]?.stockStatus ?? 'UNKNOWN';
                return (
                  <td key={product.id} className="p-4">
                    <Badge variant={status === 'IN_STOCK' ? 'default' : 'secondary'}>
                      {status.replace('_', ' ')}
                    </Badge>
                  </td>
                );
              })}
            </tr>

            {/* Attribute rows */}
            {Array.from(allAttributes).map(([slug, name]) => (
              <tr key={slug} className="border-t">
                <td className="p-4 text-sm font-medium text-muted-foreground">{name}</td>
                {compareProducts.map((product) => {
                  const attr = product.attributes?.find((a) => a.definitionSlug === slug);
                  return (
                    <td key={product.id} className="p-4 text-sm">
                      {attr?.values?.join(', ') ?? '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
