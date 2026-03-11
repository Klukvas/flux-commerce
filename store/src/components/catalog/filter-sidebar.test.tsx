import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { FilterSidebar } from './filter-sidebar';

vi.mock('urql', () => ({
  gql: (strings: TemplateStringsArray) => ({ kind: 'Document', definitions: [] }),
  useQuery: () => [
    {
      data: {
        attributeDefinitions: [
          {
            id: 'attr-1',
            name: 'Size',
            slug: 'size',
            type: 'SELECT',
            isFilterable: true,
            options: [
              { id: 'opt-s', value: 'S', position: 0 },
              { id: 'opt-m', value: 'M', position: 1 },
              { id: 'opt-l', value: 'L', position: 2 },
              { id: 'opt-xl', value: 'XL', position: 3 },
            ],
          },
          {
            id: 'attr-2',
            name: 'Material',
            slug: 'material',
            type: 'SELECT',
            isFilterable: true,
            options: [
              { id: 'opt-cotton', value: 'Cotton', position: 0 },
              { id: 'opt-poly', value: 'Polyester', position: 1 },
            ],
          },
        ],
      },
      fetching: false,
      error: null,
    },
  ],
  useMutation: () => [{ fetching: false }, vi.fn()],
}));

vi.mock('@/lib/hooks/use-catalog-filters', () => ({
  useCatalogFilters: () => ({
    sortBy: 'createdAt',
    setSortBy: vi.fn(),
    sortOrder: 'desc',
    setSortOrder: vi.fn(),
    minPrice: null,
    setMinPrice: vi.fn(),
    maxPrice: null,
    setMaxPrice: vi.fn(),
    search: '',
    setSearch: vi.fn(),
    after: null,
    setAfter: vi.fn(),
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

describe('FilterSidebar', () => {
  it('renders filters heading', () => {
    render(<FilterSidebar />);
    expect(screen.getByText(/common\.filters|filters/i)).toBeInTheDocument();
  });

  it('renders attribute filter sections', () => {
    render(<FilterSidebar />);
    expect(screen.getByText('Size')).toBeInTheDocument();
    expect(screen.getByText('Material')).toBeInTheDocument();
  });

  it('renders price range inputs', () => {
    render(<FilterSidebar />);
    const inputs = document.querySelectorAll('input[type="number"]');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });

  it('applies custom className', () => {
    render(<FilterSidebar className="custom-filter" />);
    const aside = document.querySelector('aside');
    expect(aside?.className).toContain('custom-filter');
  });

  it('renders as aside element', () => {
    render(<FilterSidebar />);
    const aside = document.querySelector('aside');
    expect(aside).toBeInTheDocument();
  });
});
