'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal, Package } from 'lucide-react';
import { useQuery } from 'urql';
import { CATALOG_VARIANTS_QUERY } from '@/operations/products';
import { useCatalogFilters } from '@/lib/hooks/use-catalog-filters';
import { ProductGrid } from '@/components/product/product-grid';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { CursorPagination } from '@/components/shared/pagination';
import { FilterSidebar } from '@/components/catalog/filter-sidebar';
import { SortSelect } from '@/components/catalog/sort-select';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { mapSortField } from '@/lib/utils/sort-field-map';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

const PAGE_SIZE = 12;

interface CatalogContentProps {
  readonly categorySlug?: string;
  readonly collectionSlug?: string;
  readonly title: string;
}

export function CatalogContent({ categorySlug, collectionSlug, title }: CatalogContentProps) {
  const t = useTranslations('catalog');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const {
    sortBy,
    sortOrder,
    minPrice,
    maxPrice,
    search,
    after,
    setAfter,
    attributeFilters,
    activeFilterCount,
  } = useCatalogFilters();

  const filter = useMemo(
    () => ({
      ...(categorySlug ? { categorySlug } : {}),
      ...(collectionSlug ? { collectionSlug } : {}),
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
    [categorySlug, collectionSlug, search, minPrice, maxPrice, attributeFilters],
  );

  const sort = useMemo(() => {
    if (!sortBy) return undefined;
    return {
      field: mapSortField(sortBy),
      direction: (sortOrder?.toUpperCase() as 'ASC' | 'DESC') ?? 'ASC',
    };
  }, [sortBy, sortOrder]);

  const [result] = useQuery({
    query: CATALOG_VARIANTS_QUERY,
    variables: {
      first: PAGE_SIZE,
      after: after ?? undefined,
      filter: Object.keys(filter).length > 0 ? filter : undefined,
      sort,
    },
  });

  const edges = result.data?.catalogVariants?.edges ?? [];
  const variants: CatalogVariant[] = edges.map((e: { node: CatalogVariant }) => e.node);
  const pageInfo = result.data?.catalogVariants?.pageInfo;
  const totalCount: number = result.data?.catalogVariants?.totalCount ?? 0;

  const handleLoadMore = useCallback(() => {
    if (pageInfo?.endCursor) {
      setAfter(pageInfo.endCursor);
    }
  }, [pageInfo?.endCursor, setAfter]);

  const isLoading = result.fetching;

  return (
    <div className="flex gap-8">
      {/* Desktop sidebar */}
      <FilterSidebar className="hidden w-64 shrink-0 lg:block" />

      {/* Main content area */}
      <div className="min-w-0 flex-1">
        {/* Header row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {!isLoading && (
              <span className="text-sm text-muted-foreground">
                {t('productsCount', { count: totalCount })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile filter trigger */}
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFilterOpen(true)}
            >
              <SlidersHorizontal className="mr-1.5 h-4 w-4" />
              {t('filters')}
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1.5 h-5 min-w-5 px-1">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>

            <SortSelect />
          </div>
        </div>

        {/* Product grid */}
        {isLoading ? (
          <ProductGridSkeleton count={PAGE_SIZE} />
        ) : variants.length === 0 ? (
          <EmptyState
            icon={Package}
            title={t('noProducts')}
            description={t('noProductsDescription')}
          />
        ) : (
          <>
            <ProductGrid variants={variants} />
            <CursorPagination
              hasNextPage={pageInfo?.hasNextPage ?? false}
              isLoading={isLoading}
              onLoadMore={handleLoadMore}
              label={t('loadMore')}
            />
          </>
        )}
      </div>

      {/* Mobile filter sheet */}
      <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
        <SheetContent side="left" className="flex w-full flex-col sm:max-w-sm">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5" />
              {t('filters')}
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex-1 -mx-6 px-6">
            <FilterSidebar />
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
}
