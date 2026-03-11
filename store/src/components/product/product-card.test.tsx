import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { ProductCard } from './product-card';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

vi.mock('@/lib/wishlist/use-wishlist', () => ({
  useWishlist: () => ({
    items: [],
    count: 0,
    toggle: vi.fn(),
    has: () => false,
    remove: vi.fn(),
    clear: vi.fn(),
  }),
}));

vi.mock('@/lib/compare/use-compare', () => ({
  useCompare: () => ({
    productIds: [],
    count: 0,
    isFull: false,
    toggle: vi.fn(),
    has: () => false,
    remove: vi.fn(),
    clear: vi.fn(),
  }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} data-testid="product-image" />,
}));

const mockVariant: CatalogVariant = {
  id: 'var-1',
  sku: 'SKU-001',
  name: 'Test Variant',
  media: [{ url: 'test.jpg', altText: 'Test Image', position: 0 }],
  prices: [{ amount: 1999, compareAtAmount: null, currencyCode: 'USD' }],
  attributeValues: [],
  product: {
    id: 'prod-1',
    name: 'Test Product',
    slug: 'test-product',
    categories: [{ id: 'c1', name: 'Category A', slug: 'category-a' }],
    media: [],
  },
};

describe('ProductCard', () => {
  it('renders variant name', () => {
    render(<ProductCard variant={mockVariant} />);
    expect(screen.getByText('Test Variant')).toBeInTheDocument();
  });

  it('renders variant image', () => {
    render(<ProductCard variant={mockVariant} />);
    const img = screen.getByTestId('product-image');
    expect(img).toBeInTheDocument();
  });

  it('links to product detail page with sku param', () => {
    render(<ProductCard variant={mockVariant} />);
    const link = screen.getByText('Test Variant').closest('a');
    expect(link).toHaveAttribute(
      'href',
      expect.stringContaining('/products/test-product?sku=SKU-001'),
    );
  });

  it('renders category name', () => {
    render(<ProductCard variant={mockVariant} />);
    expect(screen.getByText('Category A')).toBeInTheDocument();
  });

  it('renders price display', () => {
    render(<ProductCard variant={mockVariant} />);
    expect(screen.getByText('$19.99')).toBeInTheDocument();
  });

  it('shows sale badge when compareAtAmount exists and is higher', () => {
    const saleVariant: CatalogVariant = {
      ...mockVariant,
      prices: [{ amount: 1499, compareAtAmount: 1999, currencyCode: 'USD' }],
    };
    render(<ProductCard variant={saleVariant} />);
    expect(screen.getByText('$14.99')).toBeInTheDocument();
    expect(screen.getByText('$19.99')).toBeInTheDocument();
    const strikethrough = screen.getByText('$19.99');
    expect(strikethrough).toHaveClass('line-through');
  });

  it('handles variant with no media — falls back to product media', () => {
    const noMediaVariant: CatalogVariant = {
      ...mockVariant,
      media: [],
      product: {
        ...mockVariant.product!,
        media: [{ url: 'product.jpg', altText: 'Product Image', position: 0 }],
      },
    };
    render(<ProductCard variant={noMediaVariant} />);
    expect(screen.getByText('Test Variant')).toBeInTheDocument();
    const img = screen.getByTestId('product-image');
    expect(img).toHaveAttribute('src', expect.stringContaining('product.jpg'));
  });

  it('handles variant with no categories gracefully', () => {
    const noCatVariant: CatalogVariant = {
      ...mockVariant,
      product: { ...mockVariant.product!, categories: [] },
    };
    render(<ProductCard variant={noCatVariant} />);
    expect(screen.getByText('Test Variant')).toBeInTheDocument();
  });

  it('falls back to product name when variant name is empty', () => {
    const emptyNameVariant: CatalogVariant = {
      ...mockVariant,
      name: '',
    };
    render(<ProductCard variant={emptyNameVariant} />);
    expect(screen.getByText('Test Product')).toBeInTheDocument();
  });

  it('calls onQuickView with product slug and sku', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    const onQuickView = vi.fn();
    render(<ProductCard variant={mockVariant} onQuickView={onQuickView} />);
    const quickViewBtn = screen.getByRole('button', { name: /quick/i });
    await userEvent.click(quickViewBtn);
    expect(onQuickView).toHaveBeenCalledWith('test-product', 'SKU-001');
  });
});
