'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { useQuery } from 'urql';
import { ATTRIBUTE_DEFINITIONS_QUERY } from '@/operations/attributes';
import { CATEGORIES_QUERY } from '@/operations/categories';
import { useCatalogFilters } from '@/lib/hooks/use-catalog-filters';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CategoryChild {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
}

interface Category {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly parentId: string | null;
  readonly children: readonly CategoryChild[];
}

interface AttributeOption {
  readonly id: string;
  readonly value: string;
  readonly position: number;
}

interface AttributeDefinition {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly type: string;
  readonly isFilterable: boolean;
  readonly options: readonly AttributeOption[];
}

function CategoryFilter({ categories }: { readonly categories: readonly Category[] }) {
  const t = useTranslations('catalog');
  const { categorySlug, setCategorySlug, setAfter } = useCatalogFilters();

  const rootCategories = categories.filter((c) => c.parentId === null);

  return (
    <AccordionItem value="categories">
      <AccordionTrigger>{t('categories')}</AccordionTrigger>
      <AccordionContent>
        <div className="flex flex-col gap-1">
          <button
            onClick={() => {
              setCategorySlug(null);
              setAfter(null);
            }}
            className={cn(
              'rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted',
              categorySlug === null && 'font-medium text-foreground',
            )}
          >
            {t('allCategories')}
          </button>
          {rootCategories.map((cat) => (
            <div key={cat.id}>
              <button
                onClick={() => {
                  setCategorySlug(cat.slug);
                  setAfter(null);
                }}
                className={cn(
                  'w-full rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted',
                  categorySlug === cat.slug && 'bg-muted font-medium text-foreground',
                )}
              >
                {cat.name}
              </button>
              {cat.children.length > 0 && (
                <div className="ml-3 flex flex-col gap-0.5">
                  {cat.children.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => {
                        setCategorySlug(child.slug);
                        setAfter(null);
                      }}
                      className={cn(
                        'w-full rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted',
                        categorySlug === child.slug && 'bg-muted font-medium text-foreground',
                      )}
                    >
                      {child.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function PriceRangeFilter() {
  const t = useTranslations('catalog');
  const { minPrice, setMinPrice, maxPrice, setMaxPrice, setAfter } = useCatalogFilters();

  const [localMin, setLocalMin] = useState(minPrice?.toString() ?? '');
  const [localMax, setLocalMax] = useState(maxPrice?.toString() ?? '');

  const handleMinBlur = useCallback(() => {
    const parsed = parseInt(localMin, 10);
    if (localMin === '' || isNaN(parsed)) {
      setMinPrice(null);
      setAfter(null);
    } else {
      setMinPrice(parsed);
      setAfter(null);
    }
  }, [localMin, setMinPrice, setAfter]);

  const handleMaxBlur = useCallback(() => {
    const parsed = parseInt(localMax, 10);
    if (localMax === '' || isNaN(parsed)) {
      setMaxPrice(null);
      setAfter(null);
    } else {
      setMaxPrice(parsed);
      setAfter(null);
    }
  }, [localMax, setMaxPrice, setAfter]);

  const handleMinKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleMinBlur();
    },
    [handleMinBlur],
  );

  const handleMaxKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleMaxBlur();
    },
    [handleMaxBlur],
  );

  return (
    <AccordionItem value="price">
      <AccordionTrigger>{t('priceRange')}</AccordionTrigger>
      <AccordionContent>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            min={0}
            value={localMin}
            onChange={(e) => setLocalMin(e.target.value)}
            onBlur={handleMinBlur}
            onKeyDown={handleMinKeyDown}
            className="h-8 text-sm"
          />
          <span className="shrink-0 text-sm text-muted-foreground">&ndash;</span>
          <Input
            type="number"
            placeholder="Max"
            min={0}
            value={localMax}
            onChange={(e) => setLocalMax(e.target.value)}
            onBlur={handleMaxBlur}
            onKeyDown={handleMaxKeyDown}
            className="h-8 text-sm"
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function AttributeFilterSection({ definition }: { readonly definition: AttributeDefinition }) {
  const { toggleAttributeValue, isAttributeValueSelected } = useCatalogFilters();

  const sortedOptions = [...definition.options].sort((a, b) => a.position - b.position);

  return (
    <AccordionItem value={definition.slug}>
      <AccordionTrigger>{definition.name}</AccordionTrigger>
      <AccordionContent>
        <div className="flex flex-col gap-2">
          {sortedOptions.map((option) => {
            const checked = isAttributeValueSelected(definition.slug, option.value);
            return (
              <label key={option.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleAttributeValue(definition.slug, option.value)}
                />
                <span className={cn('leading-none', checked && 'font-medium')}>{option.value}</span>
              </label>
            );
          })}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function ActiveFilterBadges() {
  const t = useTranslations('catalog');
  const {
    categorySlug,
    setCategorySlug,
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    attributeFilters,
    toggleAttributeValue,
    clearFilters,
    hasActiveFilters,
    setAfter,
  } = useCatalogFilters();

  if (!hasActiveFilters) return null;

  return (
    <div className="flex flex-wrap gap-1.5 pb-2">
      {categorySlug !== null && (
        <Badge variant="secondary" className="gap-1">
          {categorySlug}
          <button
            onClick={() => {
              setCategorySlug(null);
              setAfter(null);
            }}
            className="ml-0.5 rounded-full hover:bg-muted"
            aria-label="Remove category filter"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      )}

      {minPrice !== null && (
        <Badge variant="secondary" className="gap-1">
          Min: {minPrice}
          <button
            onClick={() => {
              setMinPrice(null);
              setAfter(null);
            }}
            className="ml-0.5 rounded-full hover:bg-muted"
            aria-label={`Remove min price filter`}
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      )}

      {maxPrice !== null && (
        <Badge variant="secondary" className="gap-1">
          Max: {maxPrice}
          <button
            onClick={() => {
              setMaxPrice(null);
              setAfter(null);
            }}
            className="ml-0.5 rounded-full hover:bg-muted"
            aria-label={`Remove max price filter`}
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      )}

      {attributeFilters?.map((filter) =>
        filter.values.map((value) => (
          <Badge key={`${filter.slug}-${value}`} variant="secondary" className="gap-1">
            {value}
            <button
              onClick={() => toggleAttributeValue(filter.slug, value)}
              className="ml-0.5 rounded-full hover:bg-muted"
              aria-label={`Remove ${value} filter`}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        )),
      )}

      <Button variant="ghost" size="xs" onClick={clearFilters} className="text-muted-foreground">
        {t('clearFilters')}
      </Button>
    </div>
  );
}

export function FilterSidebar({ className }: { readonly className?: string }) {
  const t = useTranslations('catalog');
  const [attrResult] = useQuery({ query: ATTRIBUTE_DEFINITIONS_QUERY });
  const [catResult] = useQuery({ query: CATEGORIES_QUERY });

  const definitions: readonly AttributeDefinition[] =
    attrResult.data?.attributeDefinitions?.definitions?.filter(
      (d: AttributeDefinition) => d.isFilterable && d.options.length > 0,
    ) ?? [];

  const categories: readonly Category[] = catResult.data?.categories ?? [];

  const defaultOpenValues = ['categories', 'price', ...definitions.map((d) => d.slug)];

  return (
    <aside className={cn('w-full', className)}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t('filters')}</h2>
      </div>

      <ActiveFilterBadges />

      <Accordion type="multiple" defaultValue={defaultOpenValues}>
        <CategoryFilter categories={categories} />
        <PriceRangeFilter />
        {definitions.map((definition) => (
          <AttributeFilterSection key={definition.id} definition={definition} />
        ))}
      </Accordion>
    </aside>
  );
}
