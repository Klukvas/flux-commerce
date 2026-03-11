import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { EmailStep } from './email-step';

const mockMutate = vi
  .fn()
  .mockResolvedValue({ data: { setCheckoutEmail: { __typename: 'SetCheckoutEmailSuccess' } } });

vi.mock('urql', () => ({
  gql: (strings: TemplateStringsArray) => ({ kind: 'Document', definitions: [] }),
  useQuery: () => [{ data: null, fetching: false, error: null }],
  useMutation: () => [{ fetching: false }, mockMutate],
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('EmailStep', () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
    mockMutate.mockReset();
  });

  it('renders email input', () => {
    render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    const input = screen.getByRole('textbox') || document.querySelector('input[type="email"]');
    expect(input).toBeInTheDocument();
  });

  it('renders submit button', () => {
    render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    const button = screen.getByRole('button', { name: /next|checkout\.next/i });
    expect(button).toBeInTheDocument();
  });

  it('pre-fills email when defaultEmail provided', () => {
    render(<EmailStep checkoutId="co-1" defaultEmail="test@example.com" onComplete={onComplete} />);
    const input = document.querySelector('input[type="email"]') as HTMLInputElement;
    expect(input?.value).toBe('test@example.com');
  });

  it('shows validation error for invalid email on submit', async () => {
    const { user } = render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    const input = document.querySelector('input[type="email"]')!;
    await user.type(input, 'not-an-email');
    const button = screen.getByRole('button', { name: /next|checkout\.next/i });
    await user.click(button);
    await waitFor(() => {
      expect(screen.getByText('Invalid email address')).toBeInTheDocument();
    });
  });

  it('shows validation error for empty email', async () => {
    const { user } = render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    const button = screen.getByRole('button', { name: /next|checkout\.next/i });
    await user.click(button);
    // Form validation should prevent empty submission
    await waitFor(() => {
      expect(mockMutate).not.toHaveBeenCalled();
    });
  });

  it('has email placeholder text', () => {
    render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    const input = document.querySelector('input[type="email"]');
    expect(input?.getAttribute('placeholder')).toContain('example.com');
  });

  it('renders email label', () => {
    render(<EmailStep checkoutId="co-1" onComplete={onComplete} />);
    expect(screen.getByText(/checkout\.email|email/i)).toBeInTheDocument();
  });
});
