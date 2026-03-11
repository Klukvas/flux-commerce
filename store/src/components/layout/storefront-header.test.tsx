import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { StorefrontHeader } from './storefront-header';

// Mock child components that have complex dependencies
vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => ({
    cart: null,
    isLoading: false,
    itemCount: 0,
    addItem: vi.fn(),
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
    applyCoupon: vi.fn(),
    removeCoupon: vi.fn(),
  }),
}));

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

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock next/image
vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} {...props} />,
}));

// Mock urql
vi.mock('urql', () => ({
  gql: (strings: TemplateStringsArray) => ({ kind: 'Document', definitions: [] }),
  useQuery: () => [{ data: null, fetching: false, error: null }],
  useMutation: () => [{ fetching: false }, vi.fn()],
}));

// Mock auth
vi.mock('@/lib/auth/use-auth', () => ({
  useAuth: () => ({
    customer: null,
    isAuthenticated: false,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    register: vi.fn(),
  }),
}));

describe('StorefrontHeader', () => {
  it('renders the logo text', () => {
    render(<StorefrontHeader />);
    expect(screen.getByText('EFlux')).toBeInTheDocument();
  });

  it('logo links to locale root', () => {
    render(<StorefrontHeader />);
    const logo = screen.getByText('EFlux').closest('a');
    expect(logo).toHaveAttribute('href', '/en');
  });

  it('renders catalog navigation link', () => {
    render(<StorefrontHeader />);
    const links = screen.getAllByRole('link');
    const catalogLink = links.find((l) => l.getAttribute('href')?.includes('/catalog'));
    expect(catalogLink).toBeDefined();
  });

  it('renders collections navigation link', () => {
    render(<StorefrontHeader />);
    const links = screen.getAllByRole('link');
    const collectionsLink = links.find((l) => l.getAttribute('href')?.includes('/collections'));
    expect(collectionsLink).toBeDefined();
  });

  it('header element exists in the document', () => {
    render(<StorefrontHeader />);
    const header = document.querySelector('header');
    expect(header).toBeInTheDocument();
  });

  it('header has sticky positioning class', () => {
    render(<StorefrontHeader />);
    const header = document.querySelector('header');
    expect(header?.className).toContain('sticky');
  });

  it('renders wishlist link', () => {
    render(<StorefrontHeader />);
    const links = screen.getAllByRole('link');
    const wishlistLink = links.find((l) => l.getAttribute('href')?.includes('/wishlist'));
    expect(wishlistLink).toBeDefined();
  });

  it('renders compare link', () => {
    render(<StorefrontHeader />);
    const links = screen.getAllByRole('link');
    const compareLink = links.find((l) => l.getAttribute('href')?.includes('/compare'));
    expect(compareLink).toBeDefined();
  });
});
