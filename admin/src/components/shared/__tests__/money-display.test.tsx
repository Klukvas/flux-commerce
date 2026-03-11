import { describe, it, expect } from 'vitest';
import { render, screen } from '@/test/test-utils';
import { MoneyDisplay } from '../money-display';

describe('MoneyDisplay', () => {
  it('renders formatted money', () => {
    render(<MoneyDisplay amount={1999} />);
    expect(screen.getByText('$19.99')).toBeInTheDocument();
  });

  it('renders with custom currency', () => {
    render(<MoneyDisplay amount={1500} currency="EUR" />);
    const el = screen.getByText(/15/);
    expect(el).toBeInTheDocument();
  });

  it('renders zero amount', () => {
    render(<MoneyDisplay amount={0} />);
    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    render(<MoneyDisplay amount={1000} className="text-green-500" />);
    const el = screen.getByText('$10.00');
    expect(el).toHaveClass('text-green-500');
  });

  it('renders as a span element', () => {
    const { container } = render(<MoneyDisplay amount={500} />);
    expect(container.querySelector('span')).toBeInTheDocument();
  });
});
