import { describe, it, expect } from 'vitest';
import { render } from '@/test/test-utils';
import { LoadingSkeleton } from '../loading-skeleton';

describe('LoadingSkeleton', () => {
  it('renders table variant by default', () => {
    const { container } = render(<LoadingSkeleton />);
    // Table variant has border container
    expect(container.querySelector('.rounded-md.border')).toBeInTheDocument();
  });

  it('renders card variant', () => {
    const { container } = render(<LoadingSkeleton variant="card" />);
    // Card variant renders a grid
    expect(container.querySelector('.grid')).toBeInTheDocument();
  });

  it('renders form variant', () => {
    const { container } = render(<LoadingSkeleton variant="form" />);
    // Form variant has space-y-6 container
    expect(container.querySelector('.space-y-6')).toBeInTheDocument();
  });

  it('renders default 5 rows for table plus header', () => {
    const { container } = render(<LoadingSkeleton variant="table" />);
    // Header + 5 data rows = 6 total border-b p-4 divs
    const rows = container.querySelectorAll('.rounded-md.border > .border-b.p-4');
    expect(rows).toHaveLength(6);
  });

  it('renders custom number of rows for table plus header', () => {
    const { container } = render(<LoadingSkeleton variant="table" rows={3} />);
    // Header + 3 data rows = 4
    const rows = container.querySelectorAll('.rounded-md.border > .border-b.p-4');
    expect(rows).toHaveLength(4);
  });

  it('renders custom number of rows for form', () => {
    const { container } = render(<LoadingSkeleton variant="form" rows={4} />);
    const fields = container.querySelectorAll('.space-y-6 > .space-y-2');
    expect(fields).toHaveLength(4);
  });

  it('renders 4 card skeletons regardless of rows prop', () => {
    const { container } = render(<LoadingSkeleton variant="card" />);
    const cards = container.querySelectorAll('.rounded-lg.border');
    expect(cards).toHaveLength(4);
  });
});
