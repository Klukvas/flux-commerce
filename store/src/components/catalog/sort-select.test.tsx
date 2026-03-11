import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { SortSelect } from './sort-select';

const mockSetSortBy = vi.fn();
const mockSetSortOrder = vi.fn();
const mockSetAfter = vi.fn();

vi.mock('@/lib/hooks/use-catalog-filters', () => ({
  useCatalogFilters: () => ({
    sortBy: 'createdAt',
    setSortBy: mockSetSortBy,
    sortOrder: 'desc',
    setSortOrder: mockSetSortOrder,
    after: null,
    setAfter: mockSetAfter,
    minPrice: null,
    setMinPrice: vi.fn(),
    maxPrice: null,
    setMaxPrice: vi.fn(),
    search: '',
    setSearch: vi.fn(),
    attributeFilters: null,
    setAttributeFilters: vi.fn(),
    toggleAttributeValue: vi.fn(),
    isAttributeValueSelected: () => false,
    clearFilters: vi.fn(),
    hasActiveFilters: false,
    activeFilterCount: 0,
  }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('SortSelect', () => {
  it('renders sort select trigger', () => {
    render(<SortSelect />);
    const trigger = screen.getByRole('combobox');
    expect(trigger).toBeInTheDocument();
  });

  it('has a default sort option selected', () => {
    render(<SortSelect />);
    const trigger = screen.getByRole('combobox');
    // sortBy=createdAt + sortOrder=desc maps to 'newest'; translation mock returns the key
    expect(trigger).toHaveTextContent(/sortNewest/i);
  });

  it('renders with proper width class', () => {
    render(<SortSelect />);
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass('w-[180px]');
  });
});
