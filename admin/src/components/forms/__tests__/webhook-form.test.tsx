import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { WebhookForm } from '../webhook-form';

describe('WebhookForm', () => {
  const defaultProps = {
    onSubmit: vi.fn().mockResolvedValue(undefined),
  };

  it('renders URL field', () => {
    render(<WebhookForm {...defaultProps} />);
    expect(screen.getByPlaceholderText('https://')).toBeInTheDocument();
  });

  it('renders event types field', () => {
    render(<WebhookForm {...defaultProps} />);
    expect(screen.getByLabelText('webhooksPage.eventTypes')).toBeInTheDocument();
  });

  it('renders description field', () => {
    render(<WebhookForm {...defaultProps} />);
    expect(screen.getByLabelText('webhooksPage.description')).toBeInTheDocument();
  });

  it('does not show isActive toggle in create mode', () => {
    render(<WebhookForm {...defaultProps} />);
    expect(screen.queryByText('webhooksPage.isActive')).not.toBeInTheDocument();
  });

  it('shows isActive toggle in edit mode', () => {
    render(<WebhookForm {...defaultProps} isEdit />);
    expect(screen.getByText('webhooksPage.isActive')).toBeInTheDocument();
  });

  it('shows save button', () => {
    render(<WebhookForm {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'common.save' })).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<WebhookForm {...defaultProps} isLoading />);
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('populates default values', () => {
    render(
      <WebhookForm
        {...defaultProps}
        defaultValues={{ url: 'https://example.com', eventTypes: ['order.placed'] }}
      />,
    );
    expect(screen.getByDisplayValue('https://example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('order.placed')).toBeInTheDocument();
  });

  it('validates required URL and eventTypes', async () => {
    const onSubmit = vi.fn();
    const { user } = render(<WebhookForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('submits with valid data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { user } = render(
      <WebhookForm
        onSubmit={onSubmit}
        defaultValues={{
          url: 'https://example.com/wh',
          eventTypes: ['order.placed'],
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });
});
