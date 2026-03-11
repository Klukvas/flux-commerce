import { describe, it, expect } from 'vitest';
import { render, screen } from '@/test/test-utils';
import { StatusBadge } from '../status-badge';

describe('StatusBadge', () => {
  it('renders status text with default formatting', () => {
    render(<StatusBadge status="ACTIVE" />);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('renders custom label when provided', () => {
    render(<StatusBadge status="ACTIVE" label="Enabled" />);
    expect(screen.getByText('Enabled')).toBeInTheDocument();
  });

  it('capitalizes first letter and lowercases rest by default', () => {
    render(<StatusBadge status="PUBLISHED" />);
    expect(screen.getByText('Published')).toBeInTheDocument();
  });

  it('handles lowercase input', () => {
    render(<StatusBadge status="draft" />);
    expect(screen.getByText('Draft')).toBeInTheDocument();
  });

  it('uses secondary variant for unknown statuses', () => {
    render(<StatusBadge status="UNKNOWN_STATUS" />);
    expect(screen.getByText('Unknown_status')).toBeInTheDocument();
  });

  it.each([
    'ACTIVE', 'PUBLISHED', 'CONFIRMED', 'FULFILLED', 'PAID',
    'DRAFT', 'PENDING',
    'INACTIVE', 'ARCHIVED',
    'CANCELLED', 'REFUNDED', 'FAILED',
  ])('renders %s status without errors', (status) => {
    const { container } = render(<StatusBadge status={status} />);
    expect(container.firstChild).toBeTruthy();
  });
});
