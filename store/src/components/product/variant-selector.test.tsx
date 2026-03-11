import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { VariantSelector } from './variant-selector';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock variant-availability util
vi.mock('@/lib/utils/variant-availability', () => ({
  getAvailableOptionValues: () => new Set(['S', 'M', 'L', 'Red', 'Blue']),
  isVariantAvailable: () => true,
  findMatchingVariant: () => undefined,
}));

const mockDefinitions = [
  {
    id: 'def-1',
    name: 'Size',
    values: [
      { id: 'S', value: 'S' },
      { id: 'M', value: 'M' },
      { id: 'L', value: 'L' },
    ],
  },
  {
    id: 'def-2',
    name: 'Color',
    values: [
      { id: 'Red', value: 'Red' },
      { id: 'Blue', value: 'Blue' },
    ],
  },
];

const mockVariants = [
  {
    id: 'v1',
    sku: 'SKU-1',
    stockStatus: 'IN_STOCK',
    options: [
      { definitionName: 'Size', valueName: 'S' },
      { definitionName: 'Color', valueName: 'Red' },
    ],
  },
  {
    id: 'v2',
    sku: 'SKU-2',
    stockStatus: 'IN_STOCK',
    options: [
      { definitionName: 'Size', valueName: 'M' },
      { definitionName: 'Color', valueName: 'Blue' },
    ],
  },
  {
    id: 'v3',
    sku: 'SKU-3',
    stockStatus: 'OUT_OF_STOCK',
    options: [
      { definitionName: 'Size', valueName: 'L' },
      { definitionName: 'Color', valueName: 'Red' },
    ],
  },
];

describe('VariantSelector', () => {
  const onOptionChange = vi.fn();

  it('renders attribute definition groups', () => {
    render(
      <VariantSelector
        definitions={mockDefinitions}
        variants={mockVariants}
        selectedOptions={{}}
        onOptionChange={onOptionChange}
      />,
    );
    expect(screen.getByText(/Size/)).toBeInTheDocument();
    expect(screen.getByText(/Color/)).toBeInTheDocument();
  });

  it('renders attribute values as buttons', () => {
    render(
      <VariantSelector
        definitions={mockDefinitions}
        variants={mockVariants}
        selectedOptions={{}}
        onOptionChange={onOptionChange}
      />,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(5); // S, M, L, Red, Blue
  });

  it('calls onOptionChange when value is clicked', async () => {
    onOptionChange.mockClear();
    const { user } = render(
      <VariantSelector
        definitions={mockDefinitions}
        variants={mockVariants}
        selectedOptions={{}}
        onOptionChange={onOptionChange}
      />,
    );
    const sButton = screen.getByRole('button', { name: 'S' });
    await user.click(sButton);
    expect(onOptionChange).toHaveBeenCalledWith('Size', 'S');
  });

  it('shows selected value in label', () => {
    render(
      <VariantSelector
        definitions={mockDefinitions}
        variants={mockVariants}
        selectedOptions={{ Size: 'M' }}
        onOptionChange={onOptionChange}
      />,
    );
    const allM = screen.getAllByText('M');
    expect(allM.length).toBeGreaterThanOrEqual(2);
  });

  it('renders color options as round buttons', () => {
    render(
      <VariantSelector
        definitions={mockDefinitions}
        variants={mockVariants}
        selectedOptions={{}}
        onOptionChange={onOptionChange}
      />,
    );
    const colorButtons = document.querySelectorAll('.rounded-full');
    expect(colorButtons.length).toBeGreaterThan(0);
  });

  it('renders empty when no definitions provided', () => {
    const { container } = render(
      <VariantSelector
        definitions={[]}
        variants={[]}
        selectedOptions={{}}
        onOptionChange={onOptionChange}
      />,
    );
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBe(0);
  });
});
