'use client';

import { useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { handleMutationResult } from '@/lib/utils/result';
import { CategoryForm, type CategoryFormValues } from '@/components/forms/category-form';
import {
  CATEGORY_QUERY,
  CATEGORIES_QUERY,
  UPDATE_CATEGORY_MUTATION,
  CREATE_CATEGORY_MUTATION,
  DELETE_CATEGORY_MUTATION,
} from '@/operations/categories';

interface CategoryChild {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly position: number;
  readonly productCount: number;
}

interface CategoryDetail {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly position: number;
  readonly parentId: string | null;
  readonly metaTitle: string | null;
  readonly metaDescription: string | null;
  readonly children: ReadonlyArray<CategoryChild>;
  readonly parent: { readonly id: string; readonly name: string } | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export default function CategoryDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const t = useTranslations('categories');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [addChildOpen, setAddChildOpen] = useState(false);
  const [deleteChildTarget, setDeleteChildTarget] = useState<{
    readonly id: string;
    readonly productCount: number;
  } | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: CATEGORY_QUERY,
    variables: { id },
  });

  const [{ data: allCatsData }] = useQuery({
    query: CATEGORIES_QUERY,
    variables: {},
  });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_CATEGORY_MUTATION);
  const [{ fetching: creatingChild }, executeCreateChild] = useMutation(CREATE_CATEGORY_MUTATION);
  const [{ fetching: deletingChild }, executeDeleteChild] = useMutation(DELETE_CATEGORY_MUTATION);

  const category: CategoryDetail | null = data?.categoryById ?? null;

  const flatCategoryOptions =
    allCatsData?.categories
      ?.filter((c: { id: string }) => c.id !== id)
      ?.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })) ?? [];

  const handleUpdate = useCallback(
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

      const result = await executeUpdate({ id, input });
      handleMutationResult(result.data?.updateCategory, {
        successType: 'UpdateCategorySuccess',
        successMessage: t('categoryUpdated'),
        onSuccess: () => {
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [id, executeUpdate, t, reexecuteQuery],
  );

  const handleCreateChild = useCallback(
    async (values: CategoryFormValues) => {
      const input = {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        parentId: id,
        position: values.sortOrder,
        metaTitle: values.metaTitle || undefined,
        metaDescription: values.metaDescription || undefined,
      };

      const result = await executeCreateChild({ input });
      handleMutationResult(result.data?.createCategory, {
        successType: 'CreateCategorySuccess',
        successMessage: t('categoryCreated'),
        onSuccess: () => {
          setAddChildOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [id, executeCreateChild, t, reexecuteQuery],
  );

  const handleDeleteChild = useCallback(async () => {
    if (!deleteChildTarget) return;

    const result = await executeDeleteChild({ id: deleteChildTarget.id });
    handleMutationResult(result.data?.deleteCategory, {
      successType: 'DeleteCategorySuccess',
      successMessage: t('categoryDeleted'),
      onSuccess: () => {
        setDeleteChildTarget(null);
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
  }, [deleteChildTarget, executeDeleteChild, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton variant="form" />;

  if (!category) {
    return (
      <div className="space-y-4">
        <Link
          href={`/${locale}/categories`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {tCommon('back')}
        </Link>
        <p className="text-muted-foreground">{tCommon('noData')}</p>
      </div>
    );
  }

  const formDefaults: Partial<CategoryFormValues> = {
    name: category.name,
    slug: category.slug,
    description: category.description ?? '',
    parentId: category.parentId ?? '',
    sortOrder: category.position,
    metaTitle: category.metaTitle ?? '',
    metaDescription: category.metaDescription ?? '',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href={`/${locale}/categories`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {tCommon('back')}
        </Link>
        <h1 className="text-2xl font-bold">{category.name}</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('editCategory')}</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryForm
            key={category.updatedAt}
            defaultValues={formDefaults}
            onSubmit={handleUpdate}
            isLoading={updating}
            categories={flatCategoryOptions}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t('subcategories')}</CardTitle>
          <Button size="sm" onClick={() => setAddChildOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('addSubcategory')}
          </Button>
        </CardHeader>
        <CardContent>
          {category.children.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">{t('noSubcategories')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('categoryName')}</TableHead>
                  <TableHead>{tCommon('slug')}</TableHead>
                  <TableHead>{tCommon('sortOrder')}</TableHead>
                  <TableHead className="w-[60px]">{tCommon('actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {category.children.map((child) => (
                  <TableRow key={child.id}>
                    <TableCell className="font-medium">
                      <Link href={`/${locale}/categories/${child.id}`} className="hover:underline">
                        {child.name}
                      </Link>
                    </TableCell>
                    <TableCell>{child.slug}</TableCell>
                    <TableCell>{child.position}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive"
                        onClick={() =>
                          setDeleteChildTarget({ id: child.id, productCount: child.productCount })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={addChildOpen} onOpenChange={setAddChildOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('addSubcategory')}</DialogTitle>
          </DialogHeader>
          <CategoryForm onSubmit={handleCreateChild} isLoading={creatingChild} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteChildTarget}
        onOpenChange={(open) => !open && setDeleteChildTarget(null)}
        title={t('deleteCategory')}
        description={
          deleteChildTarget && deleteChildTarget.productCount > 0
            ? `${t('deleteCategoryDescription')} ${t('deleteCategoryProductsWarning', { count: deleteChildTarget.productCount })}`
            : t('deleteCategoryDescription')
        }
        loading={deletingChild}
        onConfirm={handleDeleteChild}
      />
    </div>
  );
}
