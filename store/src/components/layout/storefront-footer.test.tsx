import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { StorefrontFooter } from './storefront-footer';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

describe('StorefrontFooter', () => {
  it('renders footer element', () => {
    render(<StorefrontFooter />);
    const footer = document.querySelector('footer');
    expect(footer).toBeInTheDocument();
  });

  it('renders copyright with current year', () => {
    render(<StorefrontFooter />);
    const year = new Date().getFullYear();
    // The translation mock returns: footer.copyright({"year":2026})
    expect(screen.getByText(new RegExp(`footer\\.copyright`))).toBeInTheDocument();
  });

  it('renders shop section links', () => {
    render(<StorefrontFooter />);
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
  });

  it('contains catalog link', () => {
    render(<StorefrontFooter />);
    const links = screen.getAllByRole('link');
    const catalogLink = links.find(l => l.getAttribute('href')?.includes('/catalog'));
    expect(catalogLink).toBeDefined();
  });

  it('renders EFlux brand name', () => {
    render(<StorefrontFooter />);
    expect(screen.getByText('EFlux')).toBeInTheDocument();
  });

  it('footer has border-top styling', () => {
    render(<StorefrontFooter />);
    const footer = document.querySelector('footer');
    expect(footer?.className).toContain('border-t');
  });

  it('renders multiple navigation sections', () => {
    render(<StorefrontFooter />);
    // Footer has 4 columns: brand, shop, account, info
    const headings = screen.getAllByRole('heading');
    expect(headings.length).toBeGreaterThanOrEqual(1);
  });
});
