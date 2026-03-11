import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { ShippingMethodStep } from './shipping-method-step';

const mockMethods = [
  {
    id: 'sm-1',
    name: 'Standard Shipping',
    carrier: 'NovaPoshta',
    minDeliveryDays: 3,
    maxDeliveryDays: 5,
    price: 500,
    currencyCode: 'UAH',
  },
  {
    id: 'sm-2',
    name: 'Express Shipping',
    carrier: 'NovaPoshta',
    minDeliveryDays: 1,
    maxDeliveryDays: 2,
    price: 1200,
    currencyCode: 'UAH',
  },
];

vi.mock('urql', () => ({
  gql: (strings: TemplateStringsArray) => ({ kind: 'Document', definitions: [] }),
  useQuery: () => [
    {
      data: { availableShippingMethods: mockMethods },
      fetching: false,
      error: null,
    },
  ],
  useMutation: () => [{ fetching: false }, vi.fn()],
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('ShippingMethodStep', () => {
  const defaultProps = {
    checkoutId: 'co-1',
    countryCode: 'UA',
    currencyCode: 'UAH',
    subtotal: 10000,
    onComplete: vi.fn(),
  };

  it('renders shipping methods', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    expect(screen.getByText('Standard Shipping')).toBeInTheDocument();
    expect(screen.getByText('Express Shipping')).toBeInTheDocument();
  });

  it('renders delivery estimates', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    // Translation mock returns: checkout.deliveryEstimate({"min":3,"max":5})
    const estimates = screen.getAllByText(/deliveryEstimate/);
    expect(estimates.length).toBeGreaterThanOrEqual(2); // one per method
  });

  it('renders continue button', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    const button = screen.getByRole('button', { name: /next|checkout\.next/i });
    expect(button).toBeInTheDocument();
  });

  it('continue button is disabled when no method selected', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    const button = screen.getByRole('button', { name: /next|checkout\.next/i });
    expect(button).toBeDisabled();
  });

  it('selects method on click', async () => {
    const { user } = render(<ShippingMethodStep {...defaultProps} />);
    const methodButton = screen.getByText('Standard Shipping').closest('button')!;
    await user.click(methodButton);
    // After selection, the continue button should be enabled
    const continueBtn = screen.getByRole('button', { name: /next|checkout\.next/i });
    expect(continueBtn).not.toBeDisabled();
  });

  it('pre-selects defaultMethodId if provided', () => {
    render(<ShippingMethodStep {...defaultProps} defaultMethodId="sm-1" />);
    const continueBtn = screen.getByRole('button', { name: /next|checkout\.next/i });
    expect(continueBtn).not.toBeDisabled();
  });

  it('renders method prices', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    // Each method renders a MoneyDisplay; there should be one price span per method
    const priceSpans = document.querySelectorAll('.font-semibold');
    expect(priceSpans.length).toBeGreaterThanOrEqual(mockMethods.length);
  });

  it('shows select shipping method text', () => {
    render(<ShippingMethodStep {...defaultProps} />);
    expect(screen.getByText(/selectShippingMethod/i)).toBeInTheDocument();
  });
});
