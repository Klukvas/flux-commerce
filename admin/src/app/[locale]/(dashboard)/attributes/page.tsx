'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import { Plus, MoreHorizontal, Pencil, Trash2, Settings2 } from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS_QUERY,
  CREATE_ATTRIBUTE_DEFINITION_MUTATION,
  DELETE_ATTRIBUTE_DEFINITION_MUTATION,
} from '@/operations/attributes';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import {
  AttributeDefinitionForm,
  type AttributeFormValues,
} from '@/components/forms/attribute-definition-form';

interface AttributeDefinition {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly type: string;
  readonly isFilterable: boolean;
  readonly unit: string | null;
  readonly createdAt: string;
}

interface PageInfo {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

const DEFAULT_LIMIT = 10;

export default function AttributesPage() {
  const t = useTranslations('attributes');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: ATTRIBUTE_DEFINITIONS_QUERY,
    variables: { page, limit: DEFAULT_LIMIT },
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_ATTRIBUTE_DEFINITION_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_ATTRIBUTE_DEFINITION_MUTATION);

  const definitions: ReadonlyArray<AttributeDefinition> = useMemo(
    () => data?.attributeDefinitions?.definitions ?? [],
    [data],
  );

  const pageInfo: PageInfo | null = useMemo(
    () => data?.attributeDefinitions?.pageInfo ?? null,
    [data],
  );

  const pageCount = useMemo(
    () => (pageInfo ? Math.ceil(pageInfo.total / pageInfo.limit) : 0),
    [pageInfo],
  );

  const columns: ColumnDef<AttributeDefinition, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('attributeName')} />
        ),
        cell: ({ row }) => (
          <Link
            href={`/${locale}/attributes/${row.original.id}`}
            className="font-medium hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: 'type',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('type')} />,
        cell: ({ row }) => <Badge variant="outline">{row.original.type}</Badge>,
      },
      {
        accessorKey: 'isFilterable',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('isFilterable')} />,
        cell: ({ row }) => (
          <span>{row.original.isFilterable ? tCommon('yes') : tCommon('no')}</span>
        ),
      },
      {
        accessorKey: 'unit',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('unit')} />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.unit ?? '-'}</span>
        ),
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
                <Link href={`/${locale}/attributes/${row.original.id}`}>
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

  const { table } = useDataTable({
    data: definitions as AttributeDefinition[],
    columns,
    pageCount,
    defaultPageSize: DEFAULT_LIMIT,
  });

  const handleCreate = useCallback(
    async (values: AttributeFormValues) => {
      const input = {
        name: values.name,
        slug: values.slug || undefined,
        type: values.type,
        isFilterable: values.isFilterable,
      };

      const result = await executeCreate({ input });
      handleMutationResult(result.data?.createAttributeDefinition, {
        successType: 'CreateAttributeDefinitionSuccess',
        successMessage: t('attributeCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;

    const result = await executeDelete({ id: deleteTarget });
    handleMutationResult(result.data?.deleteAttributeDefinition, {
      successType: 'DeleteAttributeDefinitionSuccess',
      successMessage: t('attributeDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  const handlePreviousPage = useCallback(() => {
    setPage((prev) => Math.max(1, prev - 1));
  }, []);

  const handleNextPage = useCallback(() => {
    setPage((prev) => prev + 1);
  }, []);

  if (fetching) return <LoadingSkeleton />;

  if (definitions.length === 0 && page === 1) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Settings2}
          title={t('noAttributes')}
          description={t('noAttributesDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newAttribute')}
            </Button>
          }
        />
        <CreateAttributeDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={t('newAttribute')}
          isLoading={creating}
          onSubmit={handleCreate}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newAttribute')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="name" />} />

      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handlePreviousPage}
          disabled={!pageInfo?.hasPreviousPage}
        >
          {tCommon('previous')}
        </Button>
        <span className="text-sm text-muted-foreground">
          {tCommon('page')} {page} {tCommon('of')} {pageCount}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={handleNextPage}
          disabled={!pageInfo?.hasNextPage}
        >
          {tCommon('next')}
        </Button>
      </div>

      <CreateAttributeDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t('newAttribute')}
        isLoading={creating}
        onSubmit={handleCreate}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteAttribute')}
        description={t('deleteAttributeDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function CreateAttributeDialog({
  open,
  onOpenChange,
  title,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly isLoading: boolean;
  readonly onSubmit: (values: AttributeFormValues) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <AttributeDefinitionForm onSubmit={onSubmit} isLoading={isLoading} />
      </DialogContent>
    </Dialog>
  );
}
