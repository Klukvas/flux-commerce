import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { AddToCartButton } from './add-to-cart-button';

const mockAddItem = vi.fn().mockResolvedValue(undefined);

vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => ({
    cart: null,
    isLoading: false,
    itemCount: 0,
    addItem: mockAddItem,
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
    applyCoupon: vi.fn(),
    removeCoupon: vi.fn(),
  }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('AddToCartButton', () => {
  beforeEach(() => {
    mockAddItem.mockClear();
  });

  it('renders add to cart button', () => {
    render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    // useTranslations mock returns "product.addToCart" as the button text
    expect(screen.getByText(/product\.addToCart/i)).toBeInTheDocument();
  });

  it('renders quantity controls', () => {
    render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    const buttons = screen.getAllByRole('button');
    // Should have minus, plus, and main add button
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it('calls addItem on click', async () => {
    const { user } = render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    // The add-to-cart button contains the "product.addToCart" translation key as text
    const addButton = screen.getByRole('button', { name: /product\.addToCart/i });
    await user.click(addButton);
    expect(mockAddItem).toHaveBeenCalledWith('var-1', 1);
  });

  it('quantity starts at 1', () => {
    render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    const input = document.querySelector('input[type="number"]');
    expect(input).toHaveValue(1);
  });

  it('increment increases quantity', async () => {
    const { user } = render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    // The increment button has aria-label "common.increaseQuantity" from the translation mock
    const plusButton = screen.getByRole('button', { name: /common\.increaseQuantity/i });
    await user.click(plusButton);
    const input = screen.getByRole('spinbutton');
    expect(input).toHaveValue(2);
  });

  it('disabled when no variantId', () => {
    render(<AddToCartButton variantId="" stockStatus="IN_STOCK" disabled />);
    const addButton = screen.getByRole('button', { name: /product\.addToCart/i });
    expect(addButton).toBeDisabled();
  });

  it('shows out of stock text when stock is depleted', () => {
    render(<AddToCartButton variantId="var-1" stockStatus="OUT_OF_STOCK" />);
    // useTranslations mock returns "common.outOfStock" when stock is depleted
    expect(screen.getByText(/common\.outOfStock/i)).toBeInTheDocument();
  });

  it('decrement button is disabled at quantity 1', () => {
    render(<AddToCartButton variantId="var-1" stockStatus="IN_STOCK" />);
    const buttons = screen.getAllByRole('button');
    const disabledButtons = buttons.filter((b) => b.disabled);
    expect(disabledButtons.length).toBeGreaterThanOrEqual(1);
  });
});
