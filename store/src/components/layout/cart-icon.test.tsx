import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { CartIcon } from './cart-icon';

const mockUseCart = vi.fn();

vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => mockUseCart(),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

describe('CartIcon', () => {
  it('renders cart button', () => {
    mockUseCart.mockReturnValue({ itemCount: 0, cart: null, isLoading: false });
    render(<CartIcon onClick={vi.fn()} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('calls onClick when clicked', async () => {
    mockUseCart.mockReturnValue({ itemCount: 0, cart: null, isLoading: false });
    const onClick = vi.fn();
    const { user } = render(<CartIcon onClick={onClick} />);
    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows badge with item count when items exist', () => {
    mockUseCart.mockReturnValue({ itemCount: 3, cart: null, isLoading: false });
    render(<CartIcon onClick={vi.fn()} />);
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('does not show badge when count is zero', () => {
    mockUseCart.mockReturnValue({ itemCount: 0, cart: null, isLoading: false });
    render(<CartIcon onClick={vi.fn()} />);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('shows 99+ when count exceeds 99', () => {
    mockUseCart.mockReturnValue({ itemCount: 150, cart: null, isLoading: false });
    render(<CartIcon onClick={vi.fn()} />);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('shows exact count at 99', () => {
    mockUseCart.mockReturnValue({ itemCount: 99, cart: null, isLoading: false });
    render(<CartIcon onClick={vi.fn()} />);
    expect(screen.getByText('99')).toBeInTheDocument();
  });
});
