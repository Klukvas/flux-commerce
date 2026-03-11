'use client';

import { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useQuery } from 'urql';
import { Heart, ArrowLeftRight, ChevronRight, Home } from 'lucide-react';
import {
  PRODUCT_DETAIL_QUERY,
  RELATED_VARIANTS_QUERY,
  ATTRIBUTE_DEFINITIONS_QUERY,
} from '@/operations/products';
import type { CatalogVariant } from '@/lib/types/catalog-variant';
import { findMatchingVariant, type VariantInfo } from '@/lib/utils/variant-availability';
import { ProductGallery } from '@/components/product/product-gallery';
import { VariantSelector } from '@/components/product/variant-selector';
import { AddToCartButton } from '@/components/product/add-to-cart-button';
import { MoneyDisplay } from '@/components/shared/money-display';
import { ProductGrid } from '@/components/product/product-grid';
import { ProductDetailSkeleton, ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useWishlist } from '@/lib/wishlist/use-wishlist';
import { useCompare } from '@/lib/compare/use-compare';
import { cn } from '@/lib/utils';

interface ProductDetailContentProps {
  locale: string;
  slug: string;
  initialSku?: string;
}

function StockBadge({ status }: { status: string }) {
  const tCommon = useTranslations('common');

  switch (status) {
    case 'IN_STOCK':
      return (
        <Badge variant="default" className="bg-green-600">
          {tCommon('inStock')}
        </Badge>
      );
    case 'LOW_STOCK':
      return (
        <Badge variant="default" className="bg-amber-500">
          {tCommon('lowStock')}
        </Badge>
      );
    case 'OUT_OF_STOCK':
      return <Badge variant="destructive">{tCommon('outOfStock')}</Badge>;
    default:
      return null;
  }
}

export function ProductDetailContent({ locale, slug, initialSku }: ProductDetailContentProps) {
  const t = useTranslations('product');
  const tCommon = useTranslations('common');
  const tNav = useTranslations('nav');

  const [productResult] = useQuery({
    query: PRODUCT_DETAIL_QUERY,
    variables: { slug },
  });

  const [attrDefsResult] = useQuery({
    query: ATTRIBUTE_DEFINITIONS_QUERY,
  });

  const product = productResult.data?.product;

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});

  const { toggle: toggleWishlist, has: hasInWishlist } = useWishlist();
  const { toggle: toggleCompare, has: hasInCompare } = useCompare();

  // Build a map of attribute definition ID → name (for SELECT types only)
  const selectDefMap = useMemo(() => {
    const allDefs = attrDefsResult.data?.attributeDefinitions?.definitions ?? [];
    const map = new Map<string, string>();
    for (const def of allDefs) {
      if (def.type === 'SELECT' || def.type === 'MULTI_SELECT') {
        map.set(def.id, def.name);
      }
    }
    return map;
  }, [attrDefsResult.data]);

  // Map variants from GraphQL response to VariantInfo
  const variants: VariantInfo[] = useMemo(() => {
    if (!product?.variants) return [];
    return product.variants.map(
      (v: {
        id: string;
        sku: string;
        stockStatus: string;
        attributeValues?: Array<{ attributeDefinitionId: string; value: unknown }>;
      }) => ({
        id: v.id,
        sku: v.sku,
        stockStatus: v.stockStatus ?? 'IN_STOCK',
        options: (v.attributeValues ?? [])
          .filter((av) => selectDefMap.has(av.attributeDefinitionId))
          .map((av) => ({
            definitionName: selectDefMap.get(av.attributeDefinitionId)!,
            valueName: String(av.value),
          })),
      }),
    );
  }, [product?.variants, selectDefMap]);

  // Build selector definitions from SELECT-type attribute definitions used by this product's variants
  const selectorDefinitions = useMemo(() => {
    if (variants.length === 0) return [];

    const defValuesMap = new Map<string, Set<string>>();
    const defIdMap = new Map<string, string>(); // name → id

    for (const variant of variants) {
      for (const opt of variant.options) {
        if (!defValuesMap.has(opt.definitionName)) {
          defValuesMap.set(opt.definitionName, new Set());
        }
        defValuesMap.get(opt.definitionName)!.add(opt.valueName);
      }
    }

    // Resolve definition IDs from selectDefMap
    for (const [id, name] of selectDefMap) {
      if (defValuesMap.has(name)) {
        defIdMap.set(name, id);
      }
    }

    return Array.from(defValuesMap.entries()).map(([name, values]) => ({
      id: defIdMap.get(name) ?? name,
      name,
      values: Array.from(values).map((v) => ({ id: v, value: v })),
    }));
  }, [variants, selectDefMap]);

  // Auto-select variant options: prefer initialSku match, then first variant
  const effectiveSelectedOptions = useMemo(() => {
    if (Object.keys(selectedOptions).length > 0) return selectedOptions;
    if (variants.length === 0) return {};

    // If initialSku is provided, find that variant and pre-select its options
    const targetVariant = initialSku
      ? (variants.find((v) => v.sku === initialSku) ?? variants[0])
      : variants[0];

    const initial: Record<string, string> = {};
    for (const opt of targetVariant.options) {
      initial[opt.definitionName] = opt.valueName;
    }
    return initial;
  }, [selectedOptions, variants, initialSku]);

  const selectedVariant = useMemo(
    () => findMatchingVariant(variants, effectiveSelectedOptions),
    [variants, effectiveSelectedOptions],
  );

  const handleOptionChange = useCallback((optionName: string, value: string) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [optionName]: value,
    }));
  }, []);

  // Determine the active price from the selected variant
  const price = useMemo(() => {
    if (!selectedVariant || !product?.variants) return null;
    const fullVariant = product.variants.find((v: { id: string }) => v.id === selectedVariant.id);
    return fullVariant?.prices?.[0] ?? null;
  }, [selectedVariant, product?.variants]);

  // Determine media: use variant-specific media if available, otherwise product-level
  const media = useMemo(() => {
    if (!product) return [];
    if (selectedVariant && product.variants) {
      const fullVariant = product.variants.find((v: { id: string }) => v.id === selectedVariant.id);
      if (fullVariant?.media?.length > 0) {
        return fullVariant.media;
      }
    }
    return product.media ?? [];
  }, [product, selectedVariant]);

  // Related variants query
  const primaryCategory = product?.categories?.[0];
  const [relatedResult] = useQuery({
    query: RELATED_VARIANTS_QUERY,
    variables: {
      categorySlug: primaryCategory?.slug ?? '',
      first: 5,
    },
    pause: !primaryCategory?.slug,
  });

  const relatedVariants: CatalogVariant[] = useMemo(() => {
    const edges = relatedResult.data?.catalogVariants?.edges ?? [];
    return edges
      .map((e: { node: CatalogVariant }) => e.node)
      .filter((v: CatalogVariant) => v.product?.id !== product?.id);
  }, [relatedResult.data, product?.id]);

  if (productResult.fetching) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ProductDetailSkeleton />
      </div>
    );
  }

  if (productResult.error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">{tCommon('error')}</h1>
        <p className="mt-2 text-muted-foreground">{productResult.error.message}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">{tCommon('productNotFound')}</h1>
        <p className="mt-2 text-muted-foreground">{tCommon('productNotFoundMessage')}</p>
        <Button asChild className="mt-6">
          <Link href={`/${locale}/catalog`}>{tCommon('browseProducts')}</Link>
        </Button>
      </div>
    );
  }

  const isInWishlist = hasInWishlist(product.id);
  const isInCompare = hasInCompare(product.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <li>
            <Link href={`/${locale}`} className="flex items-center hover:text-foreground">
              <Home className="h-3.5 w-3.5" />
              <span className="sr-only">{tNav('home')}</span>
            </Link>
          </li>
          {primaryCategory && (
            <>
              <li>
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li>
                <Link
                  href={`/${locale}/categories/${primaryCategory.slug}`}
                  className="hover:text-foreground"
                >
                  {primaryCategory.name}
                </Link>
              </li>
            </>
          )}
          <li>
            <ChevronRight className="h-3.5 w-3.5" />
          </li>
          <li className="font-medium text-foreground">{product.name}</li>
        </ol>
      </nav>

      {/* Product main section */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Gallery */}
        <ProductGallery media={media} />

        {/* Product info */}
        <div className="flex flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{product.name}</h1>

            {/* Price */}
            {price && (
              <div className="mt-3">
                <MoneyDisplay
                  amount={price.amount}
                  currency={price.currencyCode}
                  compareAt={price.compareAtAmount}
                  className="text-xl"
                />
              </div>
            )}
          </div>

          {/* Stock status + SKU */}
          <div className="flex items-center gap-4">
            {selectedVariant && <StockBadge status={selectedVariant.stockStatus} />}
            {selectedVariant && (
              <span className="text-sm text-muted-foreground">
                {t('sku')}: {selectedVariant.sku}
              </span>
            )}
          </div>

          {/* Variant selector */}
          {selectorDefinitions.length > 0 && (
            <VariantSelector
              definitions={selectorDefinitions}
              variants={variants}
              selectedOptions={effectiveSelectedOptions}
              onOptionChange={handleOptionChange}
            />
          )}

          {/* Add to cart */}
          {selectedVariant && (
            <AddToCartButton
              variantId={selectedVariant.id}
              stockStatus={selectedVariant.stockStatus}
            />
          )}

          {/* Wishlist + Compare buttons */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleWishlist(product.id)}
              className={cn(isInWishlist && 'text-red-500')}
            >
              <Heart className={cn('mr-2 h-4 w-4', isInWishlist && 'fill-current')} />
              {isInWishlist ? t('removeFromWishlist') : t('addToWishlist')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleCompare(product.id)}
              className={cn(isInCompare && 'text-primary')}
            >
              <ArrowLeftRight className="mr-2 h-4 w-4" />
              {isInCompare ? t('removeFromCompare') : t('addToCompare')}
            </Button>
          </div>
        </div>
      </div>

      {/* Description section */}
      {product.description && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">{t('description')}</h2>
          <div className="mt-4 max-w-3xl leading-relaxed text-muted-foreground">
            {product.description}
          </div>
        </section>
      )}

      {/* Attributes / Details table */}
      {product.attributes && product.attributes.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">{t('details')}</h2>
          <div className="mt-4 overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <tbody>
                {product.attributes.map(
                  (
                    attr: {
                      definitionId: string;
                      definitionName: string;
                      values: string[];
                    },
                    index: number,
                  ) => (
                    <tr key={attr.definitionId} className={cn(index % 2 === 0 && 'bg-muted/50')}>
                      <td className="px-4 py-3 font-medium">{attr.definitionName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{attr.values.join(', ')}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Related products */}
      {relatedVariants.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-8 text-xl font-bold">{t('relatedProducts')}</h2>
          {relatedResult.fetching ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <ProductGrid variants={relatedVariants} />
          )}
        </section>
      )}
    </div>
  );
}
