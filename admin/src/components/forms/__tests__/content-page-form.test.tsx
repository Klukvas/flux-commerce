import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { ContentPageForm } from '../content-page-form';

describe('ContentPageForm', () => {
  const defaultProps = {
    onSubmit: vi.fn().mockResolvedValue(undefined),
  };

  it('renders title field', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByLabelText('contentPages.pageTitle')).toBeInTheDocument();
  });

  it('renders slug field', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByLabelText('contentPages.slug')).toBeInTheDocument();
  });

  it('renders body field', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByLabelText('contentPages.body')).toBeInTheDocument();
  });

  it('renders status select', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByText('common.status')).toBeInTheDocument();
  });

  it('renders SEO card', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByText('common.seo')).toBeInTheDocument();
    expect(screen.getByLabelText('contentPages.seoTitle')).toBeInTheDocument();
    expect(screen.getByLabelText('contentPages.seoDescription')).toBeInTheDocument();
  });

  it('disables slug in edit mode', () => {
    render(<ContentPageForm {...defaultProps} isEdit />);
    expect(screen.getByLabelText('contentPages.slug')).toBeDisabled();
  });

  it('enables slug in create mode', () => {
    render(<ContentPageForm {...defaultProps} />);
    expect(screen.getByLabelText('contentPages.slug')).not.toBeDisabled();
  });

  it('shows loading state', () => {
    render(<ContentPageForm {...defaultProps} isLoading />);
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('populates default values', () => {
    render(
      <ContentPageForm
        {...defaultProps}
        defaultValues={{
          title: 'About Us',
          slug: 'about-us',
          body: 'Welcome',
        }}
      />,
    );
    expect(screen.getByDisplayValue('About Us')).toBeInTheDocument();
    expect(screen.getByDisplayValue('about-us')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Welcome')).toBeInTheDocument();
  });

  it('validates required fields on submit', async () => {
    const onSubmit = vi.fn();
    const { user } = render(<ContentPageForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('submits with valid data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { user } = render(
      <ContentPageForm
        onSubmit={onSubmit}
        defaultValues={{
          title: 'Test Page',
          slug: 'test-page',
          body: 'Some content here',
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });
});
