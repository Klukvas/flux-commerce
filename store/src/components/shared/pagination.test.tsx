import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { CursorPagination } from './pagination';

describe('CursorPagination', () => {
  it('renders load more button when hasNextPage is true', () => {
    render(<CursorPagination hasNextPage={true} isLoading={false} onLoadMore={vi.fn()} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('returns null when hasNextPage is false', () => {
    const { container } = render(
      <CursorPagination hasNextPage={false} isLoading={false} onLoadMore={vi.fn()} />,
    );
    expect(container.querySelector('button')).toBeNull();
  });

  it('calls onLoadMore when clicked', async () => {
    const onLoadMore = vi.fn();
    const { user } = render(
      <CursorPagination hasNextPage={true} isLoading={false} onLoadMore={onLoadMore} />,
    );
    await user.click(screen.getByRole('button'));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('shows loading state', () => {
    render(<CursorPagination hasNextPage={true} isLoading={true} onLoadMore={vi.fn()} />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('disables button when loading', () => {
    render(<CursorPagination hasNextPage={true} isLoading={true} onLoadMore={vi.fn()} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('shows custom label', () => {
    render(
      <CursorPagination hasNextPage={true} isLoading={false} onLoadMore={vi.fn()} label="Show more products" />,
    );
    expect(screen.getByText('Show more products')).toBeInTheDocument();
  });

  it('shows default label when none provided', () => {
    render(<CursorPagination hasNextPage={true} isLoading={false} onLoadMore={vi.fn()} />);
    expect(screen.getByText('Load more')).toBeInTheDocument();
  });
});
