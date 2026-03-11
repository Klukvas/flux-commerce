import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDataTable } from '../use-data-table';
import { type ColumnDef } from '@tanstack/react-table';

interface TestRow {
  id: string;
  name: string;
  status: string;
}

const columns: ColumnDef<TestRow, unknown>[] = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'status', header: 'Status' },
];

const data: TestRow[] = [
  { id: '1', name: 'Product A', status: 'ACTIVE' },
  { id: '2', name: 'Product B', status: 'DRAFT' },
  { id: '3', name: 'Product C', status: 'ARCHIVED' },
];

describe('useDataTable', () => {
  it('creates a table instance', () => {
    const { result } = renderHook(() => useDataTable({ data, columns }));

    expect(result.current.table).toBeDefined();
  });

  it('returns correct row count', () => {
    const { result } = renderHook(() => useDataTable({ data, columns }));

    expect(result.current.table.getRowModel().rows).toHaveLength(3);
  });

  it('uses default page size of 10', () => {
    const { result } = renderHook(() => useDataTable({ data, columns }));

    expect(result.current.table.getState().pagination.pageSize).toBe(10);
  });

  it('accepts custom page size', () => {
    const { result } = renderHook(() => useDataTable({ data, columns, defaultPageSize: 5 }));

    expect(result.current.table.getState().pagination.pageSize).toBe(5);
  });

  it('starts with empty sorting state', () => {
    const { result } = renderHook(() => useDataTable({ data, columns }));

    expect(result.current.table.getState().sorting).toEqual([]);
  });

  it('starts with empty column filters', () => {
    const { result } = renderHook(() => useDataTable({ data, columns }));

    expect(result.current.table.getState().columnFilters).toEqual([]);
  });

  it('enables manual pagination when pageCount is provided', () => {
    const { result } = renderHook(() => useDataTable({ data, columns, pageCount: 5 }));

    expect(result.current.table.getPageCount()).toBe(5);
  });
});
