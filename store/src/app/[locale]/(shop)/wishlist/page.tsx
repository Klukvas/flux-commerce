'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertCircle, Heart } from 'lucide-react';
import { useQuery } from 'urql';
import { useWishlist } from '@/lib/wishlist/use-wishlist';
import { PRODUCTS_QUERY } from '@/operations/products';
import { ProductGrid } from '@/components/product/product-grid';
import { EmptyState } from '@/components/shared/empty-state';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

/** Maps product-level data (from PRODUCTS_QUERY) to a CatalogVariant for the grid. */
function productToVariant(product: Record<string, unknown>): CatalogVariant {
  const variants = (product.variants as Array<Record<string, unknown>>) ?? [];
  const firstVariant = variants[0] ?? {};
  return {
    id: (firstVariant.id as string) ?? (product.id as string),
    sku: (firstVariant.sku as string) ?? '',
    name: (product.name as string) ?? '',
    prices: (firstVariant.prices as CatalogVariant['prices']) ?? [],
    media: (product.media as CatalogVariant['media']) ?? [],
    attributeValues: (firstVariant.attributeValues as CatalogVariant['attributeValues']) ?? [],
    product: {
      id: product.id as string,
      name: product.name as string,
      slug: product.slug as string,
      categories:
        (product.categories as NonNullable<CatalogVariant['product']>['categories']) ?? [],
      media: (product.media as NonNullable<CatalogVariant['product']>['media']) ?? [],
    },
  };
}

export default function WishlistPage() {
  const locale = useLocale();
  const t = useTranslations('wishlist');
  const tCommon = useTranslations('common');
  const { items } = useWishlist();

  const productIds = items.map((i) => i.productId);

  const [result] = useQuery({
    query: PRODUCTS_QUERY,
    variables: {
      first: productIds.length || 1,
      filter: { ids: productIds, status: 'ACTIVE' },
    },
    pause: productIds.length === 0,
  });

  const variants: CatalogVariant[] = useMemo(() => {
    const products: Record<string, unknown>[] =
      result.data?.products?.edges?.map((e: { node: Record<string, unknown> }) => e.node) ?? [];

    return products.map(productToVariant);
  }, [result.data]);

  if (productIds.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
        <EmptyState
          icon={Heart}
          title={t('empty')}
          description={t('emptyMessage')}
          action={{ label: tCommon('browseProducts'), href: `/${locale}/catalog` }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
      {result.fetching ? (
        <ProductGridSkeleton count={4} />
      ) : result.error ? (
        <EmptyState
          icon={AlertCircle}
          title={tCommon('error')}
          description={result.error.message}
        />
      ) : (
        <ProductGrid variants={variants} />
      )}
    </div>
  );
}
