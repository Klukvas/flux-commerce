import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { CategoryForm } from '../category-form';

describe('CategoryForm', () => {
  const defaultProps = {
    onSubmit: vi.fn().mockResolvedValue(undefined),
  };

  it('renders name field', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByLabelText('categories.categoryName')).toBeInTheDocument();
  });

  it('renders slug field', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByLabelText('common.slug')).toBeInTheDocument();
  });

  it('renders description field', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByLabelText('common.description')).toBeInTheDocument();
  });

  it('renders parent category select', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByText('categories.parentCategory')).toBeInTheDocument();
  });

  it('renders sort order field', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByLabelText('common.sortOrder')).toBeInTheDocument();
  });

  it('renders save button', () => {
    render(<CategoryForm {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'common.save' })).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<CategoryForm {...defaultProps} isLoading />);
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('populates default values', () => {
    render(
      <CategoryForm
        {...defaultProps}
        defaultValues={{ name: 'Electronics', sortOrder: 5 }}
      />,
    );
    expect(screen.getByDisplayValue('Electronics')).toBeInTheDocument();
    expect(screen.getByDisplayValue('5')).toBeInTheDocument();
  });

  it('validates required name field', async () => {
    const onSubmit = vi.fn();
    const { user } = render(<CategoryForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('submits with valid data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { user } = render(
      <CategoryForm
        onSubmit={onSubmit}
        defaultValues={{ name: 'Books', sortOrder: 0 }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });
});
