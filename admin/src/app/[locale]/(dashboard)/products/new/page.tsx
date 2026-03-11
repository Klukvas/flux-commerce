'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useQuery, useMutation } from 'urql';
import { toast } from 'sonner';
import {
  CREATE_PRODUCT_MUTATION,
  SELECT_ATTRIBUTE_DEFINITIONS_QUERY,
  CATEGORIES_SELECT_QUERY,
} from '@/operations/products';
import {
  ProductForm,
  type ProductFormValues,
  type CategorySelectItem,
} from '@/components/forms/product-form';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

export default function NewProductPage() {
  const t = useTranslations('products');
  const router = useRouter();
  const locale = useLocale();

  const [{ fetching }, executeCreate] = useMutation(CREATE_PRODUCT_MUTATION);
  const [{ data: attrData, fetching: attrFetching }] = useQuery({
    query: SELECT_ATTRIBUTE_DEFINITIONS_QUERY,
  });
  const [{ data: catData, fetching: catFetching }] = useQuery({
    query: CATEGORIES_SELECT_QUERY,
  });

  const attributeDefinitions = attrData?.attributeDefinitions?.definitions ?? [];

  const flatCategories: CategorySelectItem[] = useMemo(() => {
    const roots = catData?.categories ?? [];
    const items: CategorySelectItem[] = [];
    for (const root of roots) {
      items.push({ id: root.id, name: root.name });
      for (const child of root.children ?? []) {
        items.push({ id: child.id, name: child.name, parentName: root.name });
      }
    }
    return items;
  }, [catData]);

  async function handleSubmit(values: ProductFormValues) {
    const attributes = values.assignedAttributes?.map((a) => ({
      definitionId: a.definitionId,
      value: '',
      isRequired: a.isRequired,
    }));

    const result = await executeCreate({
      input: {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        shortDescription: values.shortDescription || undefined,
        metaTitle: values.metaTitle || undefined,
        metaDescription: values.metaDescription || undefined,
        ...(attributes?.length ? { attributes } : {}),
        ...(values.categoryIds?.length ? { categoryIds: values.categoryIds } : {}),
      },
    });

    const payload = result.data?.createProduct;
    if (payload?.__typename === 'CreateProductSuccess') {
      toast.success(t('productCreated'));
      router.push(`/${locale}/products/${payload.product.id}`);
    } else {
      toast.error(payload?.message ?? 'Failed to create product');
    }
  }

  if (attrFetching || catFetching) return <LoadingSkeleton />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t('newProduct')}</h1>
      <ProductForm
        onSubmit={handleSubmit}
        isLoading={fetching}
        attributeDefinitions={attributeDefinitions}
        categories={flatCategories}
      />
    </div>
  );
}
