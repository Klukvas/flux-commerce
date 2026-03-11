'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQuery } from 'urql';
import { Search } from 'lucide-react';
import { CATALOG_VARIANTS_QUERY } from '@/operations/products';
import { ProductGrid } from '@/components/product/product-grid';
import { EmptyState } from '@/components/shared/empty-state';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

export default function SearchPage() {
  const searchParams = useSearchParams();
  const t = useTranslations('search');
  const query = searchParams.get('q') ?? '';

  const [result] = useQuery({
    query: CATALOG_VARIANTS_QUERY,
    variables: {
      first: 24,
      filter: query ? { search: query } : undefined,
    },
    pause: query.length === 0,
  });

  const variants: CatalogVariant[] = useMemo(() => {
    const edges = result.data?.catalogVariants?.edges ?? [];
    return edges.map((e: { node: CatalogVariant }) => e.node);
  }, [result.data]);

  const totalCount: number = result.data?.catalogVariants?.totalCount ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{query ? t('resultsFor', { query }) : t('title')}</h1>
        {query && !result.fetching && variants.length > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t('stats', { count: totalCount, time: 0 })}
          </p>
        )}
      </div>

      {query.length === 0 ? (
        <EmptyState icon={Search} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : result.fetching ? (
        <ProductGridSkeleton count={8} />
      ) : variants.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t('noResults')}
          description={t('noResultsDescription', { query })}
        />
      ) : (
        <ProductGrid variants={variants} />
      )}
    </div>
  );
}
