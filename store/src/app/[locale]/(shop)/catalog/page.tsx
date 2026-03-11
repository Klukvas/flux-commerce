'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from 'urql';
import { CATALOG_VARIANTS_QUERY } from '@/operations/products';
import { useCatalogFilters } from '@/lib/hooks/use-catalog-filters';
import { ProductGrid } from '@/components/product/product-grid';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import { FilterSidebar } from '@/components/catalog/filter-sidebar';
import { Button } from '@/components/ui/button';
import { mapSortField } from '@/lib/utils/sort-field-map';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

export default function CatalogPage() {
  const t = useTranslations('catalog');
  const {
    sortBy,
    sortOrder,
    categorySlug,
    minPrice,
    maxPrice,
    search,
    after,
    setAfter,
    attributeFilters,
  } = useCatalogFilters();

  const filter = useMemo(
    () => ({
      ...(categorySlug ? { categorySlug } : {}),
      ...(search ? { search } : {}),
      ...(minPrice !== undefined && minPrice !== null ? { minPrice } : {}),
      ...(maxPrice !== undefined && maxPrice !== null ? { maxPrice } : {}),
      ...(attributeFilters?.length
        ? {
            attributes: attributeFilters.map((f) => ({
              slug: f.slug,
              values: [...f.values],
            })),
          }
        : {}),
    }),
    [categorySlug, search, minPrice, maxPrice, attributeFilters],
  );

  const sort = useMemo(
    () => ({
      field: mapSortField(sortBy),
      direction: (sortOrder?.toUpperCase() as 'ASC' | 'DESC') ?? 'DESC',
    }),
    [sortBy, sortOrder],
  );

  const [result] = useQuery({
    query: CATALOG_VARIANTS_QUERY,
    variables: {
      first: 24,
      after: after ?? undefined,
      filter: Object.keys(filter).length > 0 ? filter : undefined,
      sort,
    },
  });

  const edges = result.data?.catalogVariants?.edges ?? [];
  const variants: CatalogVariant[] = edges.map((e: { node: CatalogVariant }) => e.node);
  const totalCount: number = result.data?.catalogVariants?.totalCount ?? 0;
  const pageInfo = result.data?.catalogVariants?.pageInfo;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>

      <div className="flex gap-8">
        <FilterSidebar className="hidden w-64 shrink-0 lg:block" />

        <div className="flex-1">
          <div className="mb-4 text-sm text-muted-foreground">
            {t('productsCount', { count: totalCount })}
          </div>

          {result.fetching ? (
            <ProductGridSkeleton count={8} />
          ) : (
            <>
              <ProductGrid variants={variants} />
              {pageInfo?.hasNextPage && (
                <div className="mt-8 flex justify-center">
                  <Button variant="outline" onClick={() => setAfter(pageInfo.endCursor)}>
                    {t('loadMore')}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
