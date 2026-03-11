'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { FileText, Plus, MoreHorizontal, Pencil, Trash, Globe } from 'lucide-react';
import { toast } from 'sonner';
import {
  CONTENT_PAGES_QUERY,
  DELETE_CONTENT_PAGE_MUTATION,
  PUBLISH_CONTENT_PAGE_MUTATION,
} from '@/operations/content-pages';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

const PAGE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

type PageStatus = (typeof PAGE_STATUSES)[number];

const STATUS_I18N_KEY: Record<PageStatus, string> = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
};

interface ContentPageRow {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly status: string;
  readonly publishedAt: string | null;
  readonly createdAt: string;
}

export default function ContentPagesPage() {
  const t = useTranslations('contentPages');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();

  const [filterStatus, setFilterStatus] = useState<PageStatus | 'ALL'>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const queryVariables = useMemo(
    () => ({
      ...(filterStatus !== 'ALL' ? { status: filterStatus } : {}),
      page: 1,
      limit: 100,
    }),
    [filterStatus],
  );

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: CONTENT_PAGES_QUERY,
    variables: queryVariables,
  });

  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_CONTENT_PAGE_MUTATION);
  const [, executePublish] = useMutation(PUBLISH_CONTENT_PAGE_MUTATION);

  const pages: ReadonlyArray<ContentPageRow> = useMemo(
    () => data?.contentPages?.pages ?? [],
    [data],
  );

  const handlePublish = useCallback(
    async (id: string) => {
      try {
        const result = await executePublish({ id });
        if (result.error) {
          toast.error(result.error.message);
          return;
        }
        toast.success(t('pagePublished'));
        reexecuteQuery({ requestPolicy: 'network-only' });
      } catch {
        toast.error(tCommon('error'));
      }
    },
    [executePublish, reexecuteQuery, t, tCommon],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      const result = await executeDelete({ id: deleteTarget });
      if (result.error) {
        toast.error(result.error.message);
        return;
      }
      toast.success(t('pageDeleted'));
      reexecuteQuery({ requestPolicy: 'network-only' });
    } catch {
      toast.error(tCommon('error'));
    }
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, reexecuteQuery, t, tCommon]);

  const handleStatusFilterChange = useCallback((value: string) => {
    setFilterStatus(value as PageStatus | 'ALL');
  }, []);

  const columns: ColumnDef<ContentPageRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'title',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('pageTitle')} />,
        cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
      },
      {
        accessorKey: 'slug',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('slug')} />,
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono">
            {row.original.slug}
          </Badge>
        ),
      },
      {
        id: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={tCommon('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'publishedAt',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('publishedAt')} />,
        cell: ({ row }) => (row.original.publishedAt ? formatDate(row.original.publishedAt) : '-'),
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
              <DropdownMenuItem
                onClick={() => router.push(`/${locale}/content/pages/${row.original.id}`)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                {tCommon('edit')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handlePublish(row.original.id)}>
                <Globe className="mr-2 h-4 w-4" />
                {t('publish')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setDeleteTarget(row.original.id)}
              >
                <Trash className="mr-2 h-4 w-4" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon, locale, router, handlePublish],
  );

  const { table } = useDataTable({ data: pages as ContentPageRow[], columns });

  if (fetching) return <LoadingSkeleton />;

  if (pages.length === 0 && filterStatus === 'ALL') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={FileText}
          title={t('noPages')}
          description={t('noPagesDescription')}
          action={
            <Button asChild>
              <Link href={`/${locale}/content/pages/new`}>
                <Plus className="mr-2 h-4 w-4" />
                {t('newPage')}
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
          <Link href={`/${locale}/content/pages/new`}>
            <Plus className="mr-2 h-4 w-4" />
            {t('newPage')}
          </Link>
        </Button>
      </div>

      <DataTable
        table={table}
        toolbar={
          <DataTableToolbar
            table={table}
            searchColumn="title"
            searchPlaceholder={tCommon('search')}
          >
            <Select value={filterStatus} onValueChange={handleStatusFilterChange}>
              <SelectTrigger className="h-8 w-[150px]">
                <SelectValue placeholder={tCommon('status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{tCommon('all')}</SelectItem>
                {PAGE_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {tCommon(STATUS_I18N_KEY[status])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DataTableToolbar>
        }
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deletePage')}
        description={t('deletePageDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
