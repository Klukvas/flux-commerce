'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { toast } from 'sonner';
import Link from 'next/link';
import {
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  FolderTree,
  ChevronRight,
  ChevronDown,
  Search,
} from 'lucide-react';
import {
  CATEGORIES_QUERY,
  CREATE_CATEGORY_MUTATION,
  UPDATE_CATEGORY_MUTATION,
  DELETE_CATEGORY_MUTATION,
} from '@/operations/categories';
import { handleMutationResult } from '@/lib/utils/result';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CategoryForm, type CategoryFormValues } from '@/components/forms/category-form';

interface CategoryChild {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly position: number;
  readonly productCount: number;
}

interface CategoryNode {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
  readonly position: number;
  readonly parentId?: string | null;
  readonly productCount: number;
  readonly children: ReadonlyArray<CategoryChild>;
  readonly createdAt: string;
}

interface EditTarget {
  readonly id: string;
  readonly defaultValues: Partial<CategoryFormValues>;
}

export default function CategoriesPage() {
  const t = useTranslations('categories');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [searchTerm, setSearchTerm] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    readonly id: string;
    readonly productCount: number;
  } | null>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: CATEGORIES_QUERY,
    variables: {},
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_CATEGORY_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_CATEGORY_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_CATEGORY_MUTATION);

  const categories: ReadonlyArray<CategoryNode> = useMemo(() => data?.categories ?? [], [data]);

  const flatCategoryOptions = useMemo(
    () => categories.map((cat) => ({ id: cat.id, name: cat.name })),
    [categories],
  );

  const toggleExpanded = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const flatRows = useMemo(() => {
    const term = searchTerm.toLowerCase();
    const rows: Array<{
      readonly category: CategoryChild | CategoryNode;
      readonly depth: number;
      readonly hasChildren: boolean;
      readonly isExpanded: boolean;
    }> = [];
    for (const parent of categories) {
      const parentMatch = !term || parent.name.toLowerCase().includes(term);
      const matchingChildren = parent.children.filter(
        (child) => !term || child.name.toLowerCase().includes(term),
      );
      // Show parent if it matches, or if any child matches
      if (!parentMatch && matchingChildren.length === 0) continue;
      const visibleChildren = term ? matchingChildren : parent.children;
      const hasChildren = visibleChildren.length > 0;
      const isExpanded = term ? hasChildren : expandedIds.has(parent.id);
      rows.push({ category: parent, depth: 0, hasChildren, isExpanded });
      if (isExpanded) {
        for (const child of visibleChildren) {
          rows.push({ category: child, depth: 1, hasChildren: false, isExpanded: false });
        }
      }
    }
    return rows;
  }, [categories, expandedIds, searchTerm]);

  const handleCreate = useCallback(
    async (values: CategoryFormValues) => {
      const input = {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        parentId: values.parentId || undefined,
        position: values.sortOrder,
        metaTitle: values.metaTitle || undefined,
        metaDescription: values.metaDescription || undefined,
      };

      const result = await executeCreate({ input });
      const success = handleMutationResult(result.data?.createCategory, {
        successType: 'CreateCategorySuccess',
        successMessage: t('categoryCreated'),
        onSuccess: () => {
          setCreateOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });

      if (!success) return;
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleEdit = useCallback(
    async (values: CategoryFormValues) => {
      if (!editTarget) return;

      const input = {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        parentId: values.parentId || undefined,
        position: values.sortOrder,
        metaTitle: values.metaTitle || undefined,
        metaDescription: values.metaDescription || undefined,
      };

      const result = await executeUpdate({ id: editTarget.id, input });
      const success = handleMutationResult(result.data?.updateCategory, {
        successType: 'UpdateCategorySuccess',
        successMessage: t('categoryUpdated'),
        onSuccess: () => {
          setEditTarget(null);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });

      if (!success) return;
    },
    [editTarget, executeUpdate, t, reexecuteQuery],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;

    const result = await executeDelete({ id: deleteTarget.id });
    handleMutationResult(result.data?.deleteCategory, {
      successType: 'DeleteCategorySuccess',
      successMessage: t('categoryDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  const openEdit = useCallback((category: CategoryChild | CategoryNode) => {
    setEditTarget({
      id: category.id,
      defaultValues: {
        name: category.name,
        slug: category.slug,
        sortOrder: category.position,
        description: 'description' in category ? (category.description ?? '') : '',
        parentId: 'parentId' in category ? (category.parentId ?? '') : '',
      },
    });
  }, []);

  if (fetching) return <LoadingSkeleton />;

  if (categories.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={FolderTree}
          title={t('noCategories')}
          description={t('noCategoriesDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newCategory')}
            </Button>
          }
        />
        <CreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={t('newCategory')}
          categories={flatCategoryOptions}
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
          {t('newCategory')}
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-8"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-b px-4 py-3">
            <div className="grid grid-cols-[1fr_150px_100px_80px] gap-4 text-sm font-medium text-muted-foreground">
              <span>{t('categoryName')}</span>
              <span>{tCommon('slug')}</span>
              <span>{tCommon('sortOrder')}</span>
              <span className="text-right">{tCommon('actions')}</span>
            </div>
          </div>
          {flatRows.map((row) => (
            <CategoryRow
              key={row.category.id}
              category={row.category}
              depth={row.depth}
              hasChildren={row.hasChildren}
              isExpanded={row.isExpanded}
              onToggle={() => toggleExpanded(row.category.id)}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              locale={locale}
              actionsLabel={tCommon('actions')}
              editLabel={tCommon('edit')}
              deleteLabel={tCommon('delete')}
            />
          ))}
        </CardContent>
      </Card>

      <CreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t('newCategory')}
        categories={flatCategoryOptions}
        isLoading={creating}
        onSubmit={handleCreate}
      />

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editCategory')}</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <CategoryForm
              defaultValues={editTarget.defaultValues}
              onSubmit={handleEdit}
              isLoading={updating}
              categories={flatCategoryOptions.filter((c) => c.id !== editTarget.id)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteCategory')}
        description={
          deleteTarget && deleteTarget.productCount > 0
            ? `${t('deleteCategoryDescription')} ${t('deleteCategoryProductsWarning', { count: deleteTarget.productCount })}`
            : t('deleteCategoryDescription')
        }
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function CreateDialog({
  open,
  onOpenChange,
  title,
  categories,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly categories: ReadonlyArray<{ id: string; name: string }>;
  readonly isLoading: boolean;
  readonly onSubmit: (values: CategoryFormValues) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <CategoryForm onSubmit={onSubmit} isLoading={isLoading} categories={categories} />
      </DialogContent>
    </Dialog>
  );
}

function CategoryRow({
  category,
  depth,
  hasChildren,
  isExpanded,
  onToggle,
  onEdit,
  onDelete,
  locale,
  actionsLabel,
  editLabel,
  deleteLabel,
}: {
  readonly category: CategoryChild | CategoryNode;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly isExpanded: boolean;
  readonly onToggle: () => void;
  readonly onEdit: (category: CategoryChild | CategoryNode) => void;
  readonly onDelete: (target: { readonly id: string; readonly productCount: number }) => void;
  readonly locale: string;
  readonly actionsLabel: string;
  readonly editLabel: string;
  readonly deleteLabel: string;
}) {
  return (
    <div className="grid grid-cols-[1fr_150px_100px_80px] gap-4 border-b px-4 py-3 text-sm last:border-b-0">
      <span
        className="flex items-center gap-1 font-medium"
        style={{ paddingLeft: `${depth * 24}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={onToggle}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-muted"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        ) : (
          <span className="w-5 shrink-0" />
        )}
        <Link href={`/${locale}/categories/${category.id}`} className="hover:underline">
          {category.name}
        </Link>
      </span>
      <span className="text-muted-foreground">{category.slug}</span>
      <span className="text-muted-foreground">{category.position}</span>
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0" aria-label={actionsLabel}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(category)}>
              <Pencil className="mr-2 h-4 w-4" />
              {editLabel}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => onDelete({ id: category.id, productCount: category.productCount })}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {deleteLabel}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
