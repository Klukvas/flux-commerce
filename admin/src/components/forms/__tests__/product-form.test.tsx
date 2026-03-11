import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { ProductForm } from '../product-form';

describe('ProductForm', () => {
  const defaultProps = {
    onSubmit: vi.fn().mockResolvedValue(undefined),
  };

  it('renders all basic fields', () => {
    render(<ProductForm {...defaultProps} />);
    expect(screen.getByLabelText('products.productName')).toBeInTheDocument();
    expect(screen.getByLabelText('products.slug')).toBeInTheDocument();
    expect(screen.getByLabelText('products.description')).toBeInTheDocument();
  });

  it('renders SEO card', () => {
    render(<ProductForm {...defaultProps} />);
    expect(screen.getByText('common.seo')).toBeInTheDocument();
    expect(screen.getByLabelText('common.metaTitle')).toBeInTheDocument();
    expect(screen.getByLabelText('common.metaDescription')).toBeInTheDocument();
  });

  it('renders save button', () => {
    render(<ProductForm {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'common.save' })).toBeInTheDocument();
  });

  it('shows loading state on button', () => {
    render(<ProductForm {...defaultProps} isLoading />);
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('populates default values', () => {
    render(<ProductForm {...defaultProps} defaultValues={{ name: 'Widget', slug: 'widget' }} />);
    expect(screen.getByDisplayValue('Widget')).toBeInTheDocument();
    expect(screen.getByDisplayValue('widget')).toBeInTheDocument();
  });

  it('validates required name field', async () => {
    const onSubmit = vi.fn();
    const { user } = render(<ProductForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('submits with valid data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { user } = render(
      <ProductForm
        onSubmit={onSubmit}
        defaultValues={{
          name: 'Test Product',
          slug: 'test-product',
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });
});
