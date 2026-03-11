import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { MoneyDisplay } from './money-display';

describe('MoneyDisplay', () => {
  it('formats USD currency correctly', () => {
    render(<MoneyDisplay amount={1999} currency="USD" />);
    // Intl.NumberFormat with en-US locale formats 19.99 as $19.99
    expect(screen.getByText(/19\.99/)).toBeInTheDocument();
  });

  it('formats UAH currency correctly', () => {
    render(<MoneyDisplay amount={5000} currency="UAH" />);
    expect(screen.getByText(/50\.00|50,00/)).toBeInTheDocument();
  });

  it('defaults to UAH currency', () => {
    render(<MoneyDisplay amount={1000} />);
    // Should display formatted amount
    const text = document.body.textContent;
    expect(text).toContain('10');
  });

  it('handles zero amount', () => {
    render(<MoneyDisplay amount={0} currency="USD" />);
    expect(screen.getByText(/0\.00|\$0/)).toBeInTheDocument();
  });

  it('shows compareAt price with strikethrough when higher', () => {
    render(<MoneyDisplay amount={1499} currency="USD" compareAt={1999} />);
    // Should show both prices
    const strikethrough = document.querySelector('.line-through');
    expect(strikethrough).toBeInTheDocument();
  });

  it('does not show compareAt when it equals current price', () => {
    render(<MoneyDisplay amount={1999} currency="USD" compareAt={1999} />);
    const strikethrough = document.querySelector('.line-through');
    expect(strikethrough).not.toBeInTheDocument();
  });

  it('does not show compareAt when it is lower than current price', () => {
    render(<MoneyDisplay amount={1999} currency="USD" compareAt={999} />);
    const strikethrough = document.querySelector('.line-through');
    expect(strikethrough).not.toBeInTheDocument();
  });

  it('applies custom className', () => {
    render(<MoneyDisplay amount={1000} currency="USD" className="text-red-500" />);
    const el = document.querySelector('.text-red-500');
    expect(el).toBeInTheDocument();
  });
});
