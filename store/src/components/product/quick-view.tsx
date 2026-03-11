'use client';

import { useState, useMemo, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from 'urql';
import { PRODUCT_DETAIL_QUERY, ATTRIBUTE_DEFINITIONS_QUERY } from '@/operations/products';
import { findMatchingVariant, type VariantInfo } from '@/lib/utils/variant-availability';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MoneyDisplay } from '@/components/shared/money-display';
import { VariantSelector } from '@/components/product/variant-selector';
import { AddToCartButton } from '@/components/product/add-to-cart-button';
import { resolveMediaUrl } from '@/lib/utils/storage';

interface QuickViewProps {
  productSlug: string | null;
  initialSku?: string | null;
  onClose: () => void;
}

export function QuickView({ productSlug, initialSku, onClose }: QuickViewProps) {
  const locale = useLocale();
  const t = useTranslations('product');
  const tCommon = useTranslations('common');

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});

  const [result] = useQuery({
    query: PRODUCT_DETAIL_QUERY,
    variables: { slug: productSlug! },
    pause: !productSlug,
  });

  const [attrDefsResult] = useQuery({
    query: ATTRIBUTE_DEFINITIONS_QUERY,
  });

  const product = result.data?.product ?? null;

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

  const selectorDefinitions = useMemo(() => {
    if (variants.length === 0) return [];
    const defValuesMap = new Map<string, Set<string>>();
    for (const variant of variants) {
      for (const opt of variant.options) {
        if (!defValuesMap.has(opt.definitionName)) {
          defValuesMap.set(opt.definitionName, new Set());
        }
        defValuesMap.get(opt.definitionName)!.add(opt.valueName);
      }
    }
    return Array.from(defValuesMap.entries()).map(([name, values]) => ({
      id: name,
      name,
      values: Array.from(values).map((v) => ({ id: v, value: v })),
    }));
  }, [variants]);

  // Pre-select based on initialSku if provided
  const effectiveSelectedOptions = useMemo(() => {
    if (Object.keys(selectedOptions).length > 0) return selectedOptions;
    if (variants.length === 0) return {};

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

  const price = useMemo(() => {
    if (!selectedVariant || !product?.variants) return null;
    const fullVariant = product.variants.find((v: { id: string }) => v.id === selectedVariant.id);
    return fullVariant?.prices?.[0] ?? null;
  }, [selectedVariant, product?.variants]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        setSelectedOptions({});
        onClose();
      }
    },
    [onClose],
  );

  const primaryImage = useMemo(() => {
    // Prefer selected variant's media, fall back to product media
    if (selectedVariant && product?.variants) {
      const fullVariant = product.variants.find((v: { id: string }) => v.id === selectedVariant.id);
      const variantMedia = fullVariant?.media as
        | Array<{ url: string; altText: string | null; position: number }>
        | undefined;
      if (variantMedia?.length) {
        return [...variantMedia].sort((a, b) => a.position - b.position)[0];
      }
    }
    if (!product?.media?.length) return null;
    const sorted = [...product.media].sort(
      (a: { position: number }, b: { position: number }) => a.position - b.position,
    );
    return sorted[0];
  }, [product?.media, product?.variants, selectedVariant]);

  const imageUrl = primaryImage ? resolveMediaUrl(primaryImage.url) : '/placeholder.svg';

  return (
    <Dialog open={!!productSlug} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        {result.fetching ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">{tCommon('loading')}</p>
          </div>
        ) : result.error ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-destructive">{result.error.message}</p>
          </div>
        ) : product ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">{product.name}</DialogTitle>
            </DialogHeader>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                <Image
                  src={imageUrl}
                  alt={primaryImage?.altText ?? product.name}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, 300px"
                />
              </div>

              <div className="flex flex-col gap-4">
                {price && (
                  <MoneyDisplay
                    amount={price.amount}
                    currency={price.currencyCode}
                    compareAt={price.compareAtAmount}
                    className="text-lg"
                  />
                )}

                {selectorDefinitions.length > 0 && (
                  <VariantSelector
                    definitions={selectorDefinitions}
                    variants={variants}
                    selectedOptions={effectiveSelectedOptions}
                    onOptionChange={handleOptionChange}
                  />
                )}

                {selectedVariant && (
                  <AddToCartButton
                    variantId={selectedVariant.id}
                    stockStatus={selectedVariant.stockStatus}
                  />
                )}

                <Button variant="outline" asChild className="mt-2">
                  <Link
                    href={`/${locale}/products/${product.slug}${selectedVariant ? `?sku=${selectedVariant.sku}` : ''}`}
                  >
                    {t('viewDetails')} &rarr;
                  </Link>
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">{tCommon('notFound')}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
