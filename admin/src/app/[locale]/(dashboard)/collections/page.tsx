'use client';

import { useMemo, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Pencil, Trash2, Library, Search } from 'lucide-react';
import { COLLECTIONS_QUERY, DELETE_COLLECTION_MUTATION } from '@/operations/collections';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CursorPagination } from '@/components/shared/cursor-pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface CollectionRow {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export default function CollectionsPage() {
  const t = useTranslations('collections');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: COLLECTIONS_QUERY,
    variables: { first: pageSize, after: cursor, search: searchQuery || undefined },
  });

  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_COLLECTION_MUTATION);

  const collections: readonly CollectionRow[] = useMemo(
    () => data?.collections?.edges?.map((e: { node: CollectionRow }) => e.node) ?? [],
    [data],
  );

  const pageInfo = data?.collections?.pageInfo;
  const totalCount = data?.collections?.totalCount ?? 0;

  const columns: ColumnDef<CollectionRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('collectionName')} />
        ),
        cell: ({ row }) => (
          <Link
            href={`/${locale}/collections/${row.original.slug}`}
            className="font-medium hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        id: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={tCommon('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.isActive ? 'ACTIVE' : 'INACTIVE'} />,
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={tCommon('created')} />
        ),
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/${locale}/collections/${row.original.slug}`}>
                  <Pencil className="mr-2 h-4 w-4" />
                  {tCommon('edit')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setDeleteTarget(row.original.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon, locale],
  );

  const { table } = useDataTable({ data: collections as CollectionRow[], columns });

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await executeDelete({ id: deleteTarget });
    handleMutationResult(result.data?.deleteCollection, {
      successType: 'DeleteCollectionSuccess',
      successMessage: t('collectionDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }

  function handleSearch() {
    setSearchQuery(searchInput.trim());
    setCursor(null);
    setCursorStack([]);
  }

  if (fetching && !data) return <LoadingSkeleton />;

  if (collections.length === 0 && !cursor && !searchQuery) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Library}
          title={t('noCollections')}
          description={t('noCollectionsDescription')}
          action={
            <Button asChild>
              <Link href={`/${locale}/collections/new`}>
                <Plus className="mr-2 h-4 w-4" />
                {t('newCollection')}
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button asChild>
          <Link href={`/${locale}/collections/new`}>
            <Plus className="mr-2 h-4 w-4" />
            {t('newCollection')}
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('searchPlaceholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-8"
          />
        </div>
        {searchQuery && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('');
              setSearchQuery('');
              setCursor(null);
              setCursorStack([]);
            }}
          >
            {tCommon('reset')}
          </Button>
        )}
      </div>

      <DataTable table={table} pagination={false} />

      <CursorPagination
        pageInfo={pageInfo}
        totalCount={totalCount}
        cursor={cursor}
        setCursor={setCursor}
        cursorStack={cursorStack}
        setCursorStack={setCursorStack}
        pageSize={pageSize}
        setPageSize={setPageSize}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteCollection')}
        description={t('deleteCollectionDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
