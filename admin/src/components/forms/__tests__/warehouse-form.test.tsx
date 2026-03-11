import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import { WarehouseForm } from '../warehouse-form';

describe('WarehouseForm', () => {
  const defaultProps = {
    onSubmit: vi.fn().mockResolvedValue(undefined),
  };

  it('renders name and code fields', () => {
    render(<WarehouseForm {...defaultProps} />);
    expect(screen.getByLabelText('warehousesPage.warehouseName')).toBeInTheDocument();
    expect(screen.getByLabelText('warehousesPage.warehouseCode')).toBeInTheDocument();
  });

  it('renders address card', () => {
    render(<WarehouseForm {...defaultProps} />);
    expect(screen.getByText('warehousesPage.address')).toBeInTheDocument();
    expect(screen.getByLabelText('warehousesPage.address1')).toBeInTheDocument();
    expect(screen.getByLabelText('warehousesPage.city')).toBeInTheDocument();
  });

  it('renders active toggle', () => {
    render(<WarehouseForm {...defaultProps} />);
    expect(screen.getByText('warehousesPage.isActive')).toBeInTheDocument();
  });

  it('disables code field in edit mode', () => {
    render(<WarehouseForm {...defaultProps} isEdit />);
    expect(screen.getByLabelText('warehousesPage.warehouseCode')).toBeDisabled();
  });

  it('keeps code field enabled in create mode', () => {
    render(<WarehouseForm {...defaultProps} />);
    expect(screen.getByLabelText('warehousesPage.warehouseCode')).not.toBeDisabled();
  });

  it('shows loading state', () => {
    render(<WarehouseForm {...defaultProps} isLoading />);
    expect(screen.getByText('...')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('populates default values', () => {
    render(
      <WarehouseForm
        {...defaultProps}
        defaultValues={{ name: 'Main Warehouse', code: 'MW01' }}
      />,
    );
    expect(screen.getByDisplayValue('Main Warehouse')).toBeInTheDocument();
    expect(screen.getByDisplayValue('MW01')).toBeInTheDocument();
  });

  it('validates required fields', async () => {
    const onSubmit = vi.fn();
    const { user } = render(<WarehouseForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('submits with valid data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { user } = render(
      <WarehouseForm
        onSubmit={onSubmit}
        defaultValues={{ name: 'WH', code: 'WH1' }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });
});
