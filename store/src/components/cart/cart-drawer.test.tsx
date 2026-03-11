import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { CartDrawer } from './cart-drawer';

const mockCart = {
  id: 'cart-1',
  items: [
    {
      variantId: 'var-1',
      productName: 'Test Product',
      variantSku: 'TP-001',
      quantity: 2,
      unitPrice: 1000,
      lineTotal: 2000,
      imageUrl: 'test.jpg',
      productSlug: 'test-product',
      options: [{ name: 'Size', value: 'M' }],
    },
  ],
  subtotal: 2000,
  discountTotal: 0,
  total: 2000,
  currencyCode: 'USD',
  itemCount: 2,
  coupons: [],
};

const mockUseCart = vi.fn();

vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => mockUseCart(),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} />,
}));

describe('CartDrawer', () => {
  beforeEach(() => {
    mockUseCart.mockReset();
  });

  it('renders cart title when open', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/cart\.cartDrawerTitle/)).toBeInTheDocument();
  });

  it('shows empty cart message when no items', () => {
    mockUseCart.mockReturnValue({
      cart: { ...mockCart, items: [], itemCount: 0, subtotal: 0, total: 0 },
      isLoading: false,
      itemCount: 0,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    const emptyMessages = screen.getAllByText(/cart\.empty/);
    expect(emptyMessages.length).toBeGreaterThanOrEqual(1);
  });

  it('shows continue shopping link in empty state', () => {
    mockUseCart.mockReturnValue({
      cart: { ...mockCart, items: [], itemCount: 0, subtotal: 0, total: 0 },
      isLoading: false,
      itemCount: 0,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/cart\.continueShopping/)).toBeInTheDocument();
  });

  it('renders cart items', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Test Product')).toBeInTheDocument();
  });

  it('shows item options', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('M')).toBeInTheDocument();
  });

  it('shows item quantity', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('shows subtotal', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/cart\.subtotal/)).toBeInTheDocument();
  });

  it('shows checkout button', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/cart\.checkout/)).toBeInTheDocument();
  });

  it('shows view cart link', () => {
    mockUseCart.mockReturnValue({
      cart: mockCart,
      isLoading: false,
      itemCount: 2,
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
    });
    render(<CartDrawer open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/cart\.viewCart/)).toBeInTheDocument();
  });
});
