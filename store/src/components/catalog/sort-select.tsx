'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCatalogFilters } from '@/lib/hooks/use-catalog-filters';

interface SortOption {
  readonly label: string;
  readonly value: string;
  readonly sortBy: string;
  readonly sortOrder: string;
}

function useSortOptions(): readonly SortOption[] {
  const t = useTranslations('catalog');

  return [
    { label: t('sortNewest'), value: 'newest', sortBy: 'createdAt', sortOrder: 'desc' },
    { label: t('sortPriceLow'), value: 'price-asc', sortBy: 'price', sortOrder: 'asc' },
    { label: t('sortPriceHigh'), value: 'price-desc', sortBy: 'price', sortOrder: 'desc' },
    { label: t('sortNameAz'), value: 'name-asc', sortBy: 'name', sortOrder: 'asc' },
    { label: t('sortNameZa'), value: 'name-desc', sortBy: 'name', sortOrder: 'desc' },
  ];
}

function getCurrentSortValue(sortBy: string, sortOrder: string): string {
  if (sortBy === 'createdAt' && sortOrder === 'desc') return 'newest';
  if (sortBy === 'price' && sortOrder === 'asc') return 'price-asc';
  if (sortBy === 'price' && sortOrder === 'desc') return 'price-desc';
  if (sortBy === 'name' && sortOrder === 'asc') return 'name-asc';
  if (sortBy === 'name' && sortOrder === 'desc') return 'name-desc';
  return 'newest';
}

export function SortSelect() {
  const t = useTranslations('catalog');
  const { sortBy, setSortBy, sortOrder, setSortOrder, setAfter } = useCatalogFilters();
  const options = useSortOptions();

  const currentValue = getCurrentSortValue(sortBy, sortOrder);

  const handleChange = useCallback(
    (value: string) => {
      const option = options.find((o) => o.value === value);
      if (!option) return;

      setSortBy(option.sortBy);
      setSortOrder(option.sortOrder);
      setAfter(null);
    },
    [options, setSortBy, setSortOrder, setAfter],
  );

  return (
    <Select value={currentValue} onValueChange={handleChange}>
      <SelectTrigger className="w-[180px]">
        <SelectValue placeholder={t('sortBy')} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
