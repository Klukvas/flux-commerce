import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { HeroBanner } from './hero-banner';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

describe('HeroBanner', () => {
  it('renders hero title', () => {
    render(<HeroBanner />);
    expect(screen.getByText(/home\.heroTitle/)).toBeInTheDocument();
  });

  it('renders hero subtitle', () => {
    render(<HeroBanner />);
    expect(screen.getByText(/home\.heroSubtitle/)).toBeInTheDocument();
  });

  it('renders CTA button', () => {
    render(<HeroBanner />);
    expect(screen.getByText(/home\.heroAction/)).toBeInTheDocument();
  });

  it('CTA links to catalog page', () => {
    render(<HeroBanner />);
    const ctaLink = screen.getByText(/home\.heroAction/).closest('a');
    expect(ctaLink).toHaveAttribute('href', expect.stringContaining('/catalog'));
  });

  it('renders section element', () => {
    render(<HeroBanner />);
    const section = document.querySelector('section');
    expect(section).toBeInTheDocument();
  });

  it('section has minimum height', () => {
    render(<HeroBanner />);
    const section = document.querySelector('section');
    expect(section?.className).toContain('min-h-');
  });

  it('renders with text-center alignment', () => {
    render(<HeroBanner />);
    const centered = document.querySelector('.text-center');
    expect(centered).toBeInTheDocument();
  });
});
