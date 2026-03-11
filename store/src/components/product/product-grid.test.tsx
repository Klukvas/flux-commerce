import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { ProductGrid } from './product-grid';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

vi.mock('@/lib/wishlist/use-wishlist', () => ({
  useWishlist: () => ({ items: [], count: 0, toggle: vi.fn(), has: () => false, remove: vi.fn(), clear: vi.fn() }),
}));

vi.mock('@/lib/compare/use-compare', () => ({
  useCompare: () => ({ productIds: [], count: 0, isFull: false, toggle: vi.fn(), has: () => false, remove: vi.fn(), clear: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} />,
}));

const mockVariants: CatalogVariant[] = [
  {
    id: 'v1', sku: 'SKU-1', name: 'Variant 1',
    media: [{ url: 'img1.jpg', altText: 'V1', position: 0 }],
    prices: [{ amount: 1000, compareAtAmount: null, currencyCode: 'USD' }],
    attributeValues: [],
    product: { id: 'p1', name: 'Product 1', slug: 'product-1', categories: [{ id: 'c1', name: 'Cat1', slug: 'cat1' }], media: [] },
  },
  {
    id: 'v2', sku: 'SKU-2', name: 'Variant 2',
    media: [{ url: 'img2.jpg', altText: 'V2', position: 0 }],
    prices: [{ amount: 2000, compareAtAmount: null, currencyCode: 'USD' }],
    attributeValues: [],
    product: { id: 'p2', name: 'Product 2', slug: 'product-2', categories: [{ id: 'c2', name: 'Cat2', slug: 'cat2' }], media: [] },
  },
  {
    id: 'v3', sku: 'SKU-3', name: 'Variant 3',
    media: [{ url: 'img3.jpg', altText: 'V3', position: 0 }],
    prices: [{ amount: 3000, compareAtAmount: null, currencyCode: 'USD' }],
    attributeValues: [],
    product: { id: 'p3', name: 'Product 3', slug: 'product-3', categories: [{ id: 'c3', name: 'Cat3', slug: 'cat3' }], media: [] },
  },
];

describe('ProductGrid', () => {
  it('renders all variants', () => {
    render(<ProductGrid variants={mockVariants} />);
    expect(screen.getByText('Variant 1')).toBeInTheDocument();
    expect(screen.getByText('Variant 2')).toBeInTheDocument();
    expect(screen.getByText('Variant 3')).toBeInTheDocument();
  });

  it('renders grid container', () => {
    render(<ProductGrid variants={mockVariants} />);
    const grid = document.querySelector('.grid');
    expect(grid).toBeInTheDocument();
  });

  it('renders correct number of variant cards', () => {
    render(<ProductGrid variants={mockVariants} />);
    const links = screen.getAllByRole('link').filter(l => l.getAttribute('href')?.includes('/products/'));
    expect(links.length).toBeGreaterThanOrEqual(3);
  });

  it('renders empty when no variants', () => {
    render(<ProductGrid variants={[]} />);
    expect(screen.queryByText('Variant 1')).not.toBeInTheDocument();
  });

  it('has responsive grid classes', () => {
    render(<ProductGrid variants={mockVariants} />);
    const grid = document.querySelector('.grid');
    expect(grid?.className).toContain('grid-cols-2');
  });
});
