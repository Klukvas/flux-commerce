'use client';

import { useCallback, useMemo } from 'react';
import { useQueryState, parseAsString, parseAsInteger, parseAsJson } from 'nuqs';

export interface AttributeFilter {
  readonly slug: string;
  readonly values: readonly string[];
}

function validateAttributeFilters(value: unknown): readonly AttributeFilter[] | null {
  if (
    !Array.isArray(value) ||
    !value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.slug === 'string' &&
        Array.isArray(item.values) &&
        item.values.every((v: unknown) => typeof v === 'string'),
    )
  ) {
    return null;
  }
  return value as readonly AttributeFilter[];
}

const parseAsAttributeFilters = parseAsJson<readonly AttributeFilter[]>(validateAttributeFilters);

export function useCatalogFilters() {
  const [sortBy, setSortBy] = useQueryState('sort', parseAsString.withDefault('createdAt'));
  const [sortOrder, setSortOrder] = useQueryState('order', parseAsString.withDefault('desc'));
  const [categorySlug, setCategorySlug] = useQueryState('category', parseAsString);
  const [minPrice, setMinPrice] = useQueryState('minPrice', parseAsInteger);
  const [maxPrice, setMaxPrice] = useQueryState('maxPrice', parseAsInteger);
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [after, setAfter] = useQueryState('after', parseAsString);
  const [attributeFilters, setAttributeFilters] = useQueryState('attrs', parseAsAttributeFilters);

  const toggleAttributeValue = useCallback(
    (slug: string, value: string) => {
      const current: readonly AttributeFilter[] = attributeFilters ?? [];
      const existing = current.find((f) => f.slug === slug);

      if (!existing) {
        const updated = [...current, { slug, values: [value] }];
        setAttributeFilters(updated);
        setAfter(null);
        return;
      }

      const hasValue = existing.values.includes(value);
      const updatedValues = hasValue
        ? existing.values.filter((v) => v !== value)
        : [...existing.values, value];

      if (updatedValues.length === 0) {
        const updated = current.filter((f) => f.slug !== slug);
        setAttributeFilters(updated.length > 0 ? updated : null);
      } else {
        const updated = current.map((f) => (f.slug === slug ? { ...f, values: updatedValues } : f));
        setAttributeFilters(updated);
      }
      setAfter(null);
    },
    [attributeFilters, setAttributeFilters, setAfter],
  );

  const isAttributeValueSelected = useCallback(
    (slug: string, value: string): boolean => {
      const filter = attributeFilters?.find((f) => f.slug === slug);
      return filter?.values.includes(value) ?? false;
    },
    [attributeFilters],
  );

  const clearFilters = useCallback(() => {
    setSortBy(null);
    setSortOrder(null);
    setCategorySlug(null);
    setMinPrice(null);
    setMaxPrice(null);
    setSearch(null);
    setAfter(null);
    setAttributeFilters(null);
  }, [
    setSortBy,
    setSortOrder,
    setCategorySlug,
    setMinPrice,
    setMaxPrice,
    setSearch,
    setAfter,
    setAttributeFilters,
  ]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (categorySlug !== null) count += 1;
    if (minPrice !== null) count += 1;
    if (maxPrice !== null) count += 1;
    if (search !== '') count += 1;
    if (attributeFilters) {
      count += attributeFilters.reduce((sum, f) => sum + f.values.length, 0);
    }
    return count;
  }, [categorySlug, minPrice, maxPrice, search, attributeFilters]);

  const hasActiveFilters = useMemo(
    () =>
      categorySlug !== null ||
      minPrice !== null ||
      maxPrice !== null ||
      search !== '' ||
      (attributeFilters !== null && attributeFilters.length > 0),
    [categorySlug, minPrice, maxPrice, search, attributeFilters],
  );

  return {
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    categorySlug,
    setCategorySlug,
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    search,
    setSearch,
    after,
    setAfter,
    attributeFilters,
    setAttributeFilters,
    toggleAttributeValue,
    isAttributeValueSelected,
    clearFilters,
    hasActiveFilters,
    activeFilterCount,
  };
}
