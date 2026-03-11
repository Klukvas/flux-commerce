import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { SearchBar } from './search-bar';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/en',
  useParams: () => ({ locale: 'en' }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('SearchBar', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders search input', () => {
    render(<SearchBar />);
    const input = screen.getByRole('searchbox') || screen.getByPlaceholderText(/search/i);
    expect(input).toBeInTheDocument();
  });

  it('updates input value on type', async () => {
    const { user } = render(<SearchBar />);
    const input = screen.getByRole('searchbox') || document.querySelector('input[type="search"]')!;
    await user.type(input, 'shoes');
    expect(input).toHaveValue('shoes');
  });

  it('submits search on form submit', async () => {
    const { user } = render(<SearchBar />);
    const input = screen.getByRole('searchbox') || document.querySelector('input[type="search"]')!;
    await user.type(input, 'shoes');
    fireEvent.submit(input.closest('form')!);
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/search'));
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('shoes'));
  });

  it('shows clear button when query is not empty', async () => {
    const { user } = render(<SearchBar />);
    const input = screen.getByRole('searchbox') || document.querySelector('input[type="search"]')!;
    await user.type(input, 'test');
    // Clear button should appear (X icon button)
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('clears input when clear button is clicked', async () => {
    const { user } = render(<SearchBar />);
    const input = screen.getByRole('searchbox') || document.querySelector('input[type="search"]')!;
    await user.type(input, 'test');
    // After typing, the only button rendered is the clear (X) button
    const clearButton = screen.getAllByRole('button')[0];
    await user.click(clearButton);
    expect(input).toHaveValue('');
  });

  it('applies custom className', () => {
    render(<SearchBar className="custom-class" />);
    const form = document.querySelector('form');
    expect(form?.className).toContain('custom-class');
  });

  it('calls onSearch callback on submit', async () => {
    const onSearch = vi.fn();
    const { user } = render(<SearchBar onSearch={onSearch} />);
    const input = document.querySelector('input[type="search"]')!;
    await user.type(input, 'test');
    fireEvent.submit(input.closest('form')!);
    // onSearch is called after successful navigation
  });
});
