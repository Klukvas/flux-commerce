import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { ConfirmDialog } from '../confirm-dialog';

describe('ConfirmDialog', () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    onConfirm: vi.fn(),
  };

  it('renders when open', () => {
    render(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<ConfirmDialog {...defaultProps} open={false} />);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('shows custom title', () => {
    render(<ConfirmDialog {...defaultProps} title="Delete item?" />);
    expect(screen.getByText('Delete item?')).toBeInTheDocument();
  });

  it('shows custom description', () => {
    render(<ConfirmDialog {...defaultProps} description="This cannot be undone" />);
    expect(screen.getByText('This cannot be undone')).toBeInTheDocument();
  });

  it('calls onConfirm when confirm button is clicked', async () => {
    const onConfirm = vi.fn();
    const { user } = render(
      <ConfirmDialog {...defaultProps} onConfirm={onConfirm} confirmLabel="Confirm" />,
    );

    const confirmButton = screen.getByRole('button', { name: 'Confirm' });
    await user.click(confirmButton);
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  it('disables buttons when loading', () => {
    render(<ConfirmDialog {...defaultProps} loading />);
    const buttons = screen.getAllByRole('button');
    buttons.forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  it('shows "..." when loading', () => {
    render(<ConfirmDialog {...defaultProps} loading />);
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('shows custom confirm label', () => {
    render(<ConfirmDialog {...defaultProps} confirmLabel="Yes, delete" />);
    expect(screen.getByText('Yes, delete')).toBeInTheDocument();
  });

  it('shows custom cancel label', () => {
    render(<ConfirmDialog {...defaultProps} cancelLabel="No, keep it" />);
    expect(screen.getByText('No, keep it')).toBeInTheDocument();
  });
});
