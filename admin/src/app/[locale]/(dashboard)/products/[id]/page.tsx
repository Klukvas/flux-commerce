'use client';

import { use, useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  PRODUCT_QUERY,
  UPDATE_PRODUCT_MUTATION,
  UPDATE_VARIANT_MUTATION,
  CREATE_VARIANT_MUTATION,
  DELETE_VARIANT_MUTATION,
  PUBLISH_PRODUCT_MUTATION,
  ARCHIVE_PRODUCT_MUTATION,
  SELECT_ATTRIBUTE_DEFINITIONS_QUERY,
  CATEGORIES_SELECT_QUERY,
} from '@/operations/products';
import { WAREHOUSES_QUERY, ADJUST_STOCK_MUTATION } from '@/operations/inventory';
import {
  ProductForm,
  type ProductFormValues,
  type CategorySelectItem,
} from '@/components/forms/product-form';
import { type VariantFormValues, type WarehouseOption } from '@/components/forms/variant-form';
import { VariantRow, type VariantListItem } from '@/components/forms/variant-row';
import { useMediaUpload } from '@/lib/hooks/use-media-upload';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ProductHeader } from '@/components/products/product-header';
import { ReadinessChecklist } from '@/components/products/readiness-checklist';
import { CreateVariantDialog } from '@/components/products/create-variant-dialog';

const SELECTABLE_TYPES = ['SELECT', 'MULTI_SELECT'];

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('products');
  const router = useRouter();
  const locale = useLocale();

  const [{ data, fetching }, reexecute] = useQuery({
    query: PRODUCT_QUERY,
    variables: { id },
  });

  const [{ data: attrData, error: attrError }] = useQuery({
    query: SELECT_ATTRIBUTE_DEFINITIONS_QUERY,
  });
  const [{ data: catData }] = useQuery({ query: CATEGORIES_SELECT_QUERY });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_PRODUCT_MUTATION);
  const [{ fetching: updatingVariant }, executeUpdateVariant] = useMutation(UPDATE_VARIANT_MUTATION);
  const [{ fetching: creatingVariant }, executeCreateVariant] = useMutation(CREATE_VARIANT_MUTATION);
  const [{ fetching: deletingVariant }, executeDeleteVariant] = useMutation(DELETE_VARIANT_MUTATION);
  const [{ data: whData }] = useQuery({ query: WAREHOUSES_QUERY });
  const [{ fetching: publishing }, executePublish] = useMutation(PUBLISH_PRODUCT_MUTATION);
  const [{ fetching: archiving }, executeArchive] = useMutation(ARCHIVE_PRODUCT_MUTATION);
  const [, executeAdjustStock] = useMutation(ADJUST_STOCK_MUTATION);

  const { uploadFiles, isUploading } = useMediaUpload();

  const [createVariantOpen, setCreateVariantOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [pendingMediaFiles, setPendingMediaFiles] = useState<File[]>([]);
  const [deleteVariantId, setDeleteVariantId] = useState<string | null>(null);
  const [expandedVariantId, setExpandedVariantId] = useState<string | null>(null);

  const product = data?.product;

  const allAttributeDefinitions = useMemo(
    () => attrData?.attributeDefinitions?.definitions ?? [],
    [attrData],
  );

  const assignedAttributes = useMemo(() => {
    if (!product?.attributeValues) return [];
    return product.attributeValues.map(
      (av: { attributeDefinitionId: string; isRequired: boolean }) => ({
        definitionId: av.attributeDefinitionId,
        isRequired: av.isRequired ?? false,
      }),
    );
  }, [product]);

  const variantAttributeDefinitions = useMemo(() => {
    const assignedMap = new Map(
      assignedAttributes.map((a: { definitionId: string; isRequired: boolean }) => [
        a.definitionId,
        a.isRequired,
      ]),
    );
    return allAttributeDefinitions
      .filter(
        (d: { id: string; type: string }) =>
          SELECTABLE_TYPES.includes(d.type) && assignedMap.has(d.id),
      )
      .map((d: { id: string; name: string; slug: string; type: string; options: unknown[] }) => ({
        ...d,
        isRequired: assignedMap.get(d.id) ?? false,
      }));
  }, [allAttributeDefinitions, assignedAttributes]);

  const warehouses: readonly WarehouseOption[] = useMemo(() => {
    return (whData?.warehouses ?? [])
      .filter((w: { isActive: boolean }) => w.isActive)
      .map((w: { id: string; name: string; code: string }) => ({
        id: w.id,
        name: w.name,
        code: w.code,
      }));
  }, [whData]);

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

  useEffect(() => {
    if (attrError) {
      toast.error('Failed to load attribute definitions');
    }
  }, [attrError]);

  const readiness = useMemo(() => {
    if (!product) return { hasVariant: false, hasPrice: false, hasMedia: false };
    const variants = product.variants ?? [];
    return {
      hasVariant: variants.length > 0,
      hasPrice: variants.some((v: VariantListItem) => (v.prices?.length ?? 0) > 0),
      hasMedia:
        (product.media?.length ?? 0) > 0 ||
        variants.some((v: VariantListItem) => (v.media?.length ?? 0) > 0),
    };
  }, [product]);

  async function handlePublish() {
    const result = await executePublish({ id });
    const payload = result.data?.publishProduct;
    if (payload?.__typename === 'PublishProductSuccess') {
      toast.success(t('productPublished'));
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to publish product');
    }
  }

  async function handleArchive() {
    const result = await executeArchive({ id });
    const payload = result.data?.archiveProduct;
    if (payload?.__typename === 'ArchiveProductSuccess') {
      toast.success(t('productArchived'));
      setArchiveConfirmOpen(false);
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to archive product');
      setArchiveConfirmOpen(false);
    }
  }

  async function handleSubmit(values: ProductFormValues) {
    const attributes = values.assignedAttributes?.map((a) => ({
      definitionId: a.definitionId,
      value: '',
      isRequired: a.isRequired,
    }));

    const result = await executeUpdate({
      id,
      input: {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
        shortDescription: values.shortDescription || undefined,
        metaTitle: values.metaTitle || undefined,
        metaDescription: values.metaDescription || undefined,
        ...(attributes?.length ? { attributes } : {}),
        categoryIds: values.categoryIds ?? [],
      },
    });

    const payload = result.data?.updateProduct;
    if (payload?.__typename === 'UpdateProductSuccess') {
      toast.success(t('productUpdated'));
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to update product');
    }
  }

  async function handleCreateVariant(values: VariantFormValues) {
    const prices = values.prices.map((p) => ({
      currencyCode: p.currencyCode,
      amount: Math.round(parseFloat(p.amount) * 100),
    }));

    const attributes = values.attributes
      ?.filter((a) => a.value)
      .map((a) => ({ definitionId: a.definitionId, value: a.value }));

    const result = await executeCreateVariant({
      productId: id,
      input: {
        name: values.name,
        sku: values.sku,
        prices,
        ...(attributes?.length ? { attributes } : {}),
      },
    });

    const payload = result.data?.createProductVariant;
    if (payload?.__typename === 'CreateVariantSuccess') {
      toast.success(t('variantCreated'));

      if (pendingMediaFiles.length > 0) {
        await uploadFiles(pendingMediaFiles, { variantId: payload.variant.id });
        setPendingMediaFiles([]);
      }

      if (values.initialStock && values.initialStock > 0 && values.warehouseId) {
        await executeAdjustStock({
          input: {
            variantId: payload.variant.id,
            warehouseId: values.warehouseId,
            type: 'RECEIPT',
            quantity: values.initialStock,
            note: 'Initial stock on variant creation',
          },
        });
      }

      setCreateVariantOpen(false);
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to create variant');
    }
  }

  async function handleUpdateVariant(variantId: string, values: VariantFormValues) {
    const prices = values.prices.map((p) => ({
      currencyCode: p.currencyCode,
      amount: Math.round(parseFloat(p.amount) * 100),
    }));

    const attributes = values.attributes
      ?.filter((a) => a.value)
      .map((a) => ({ definitionId: a.definitionId, value: a.value }));

    const result = await executeUpdateVariant({
      id: variantId,
      input: {
        name: values.name,
        prices,
        ...(attributes?.length ? { attributes } : {}),
      },
    });

    const payload = result.data?.updateProductVariant;
    if (payload?.__typename === 'UpdateVariantSuccess') {
      toast.success(t('variantUpdated'));
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to update variant');
    }
  }

  async function handleDeleteVariant() {
    if (!deleteVariantId) return;

    const result = await executeDeleteVariant({ id: deleteVariantId });
    const payload = result.data?.deleteProductVariant;
    if (payload?.__typename === 'DeleteVariantSuccess') {
      toast.success(t('variantDeleted'));
      setDeleteVariantId(null);
      if (expandedVariantId === deleteVariantId) setExpandedVariantId(null);
      reexecute({ requestPolicy: 'network-only' });
    } else {
      toast.error(payload?.message ?? 'Failed to delete variant');
      setDeleteVariantId(null);
    }
  }

  useEffect(() => {
    if (!fetching && !data?.product) {
      router.push(`/${locale}/products`);
    }
  }, [fetching, data, router, locale]);

  if (!data?.product && fetching) return <LoadingSkeleton variant="form" />;
  if (!product) return <LoadingSkeleton variant="form" />;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <ProductHeader
        name={product.name}
        status={product.status}
        readiness={readiness}
        publishing={publishing}
        archiving={archiving}
        onPublish={handlePublish}
        onArchive={() => setArchiveConfirmOpen(true)}
      />

      {product.status === 'DRAFT' && <ReadinessChecklist readiness={readiness} />}

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">{t('title')}</TabsTrigger>
          <TabsTrigger value="variants">
            {t('variants')}
            <Badge variant="secondary" className="ml-1.5">
              {product.variants?.length ?? 0}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4">
          <ProductForm
            productId={id}
            defaultValues={{
              name: product.name,
              slug: product.slug,
              description: product.description ?? '',
              shortDescription: product.shortDescription ?? '',
              metaTitle: product.metaTitle ?? '',
              metaDescription: product.metaDescription ?? '',
              categoryIds: product.categories?.map((c: { id: string }) => c.id) ?? [],
              assignedAttributes,
            }}
            onSubmit={handleSubmit}
            isLoading={updating}
            attributeDefinitions={allAttributeDefinitions}
            categories={flatCategories}
          />
        </TabsContent>

        <TabsContent value="variants" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('variants')}</CardTitle>
              <Button size="sm" onClick={() => setCreateVariantOpen(true)}>
                <Plus className="mr-1 h-4 w-4" />
                {t('addVariant')}
              </Button>
            </CardHeader>
            <CardContent>
              {product.variants?.length ? (
                <div className="space-y-3">
                  {product.variants.map((variant: VariantListItem) => (
                    <VariantRow
                      key={variant.id}
                      variant={variant}
                      attributeDefinitions={variantAttributeDefinitions}
                      warehouses={warehouses}
                      expanded={expandedVariantId === variant.id}
                      onToggle={() =>
                        setExpandedVariantId(expandedVariantId === variant.id ? null : variant.id)
                      }
                      onUpdate={(values) => handleUpdateVariant(variant.id, values)}
                      onDelete={() => setDeleteVariantId(variant.id)}
                      onMediaChange={() => reexecute({ requestPolicy: 'network-only' })}
                      isUpdating={updatingVariant}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t('noVariants')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateVariantDialog
        open={createVariantOpen}
        onOpenChange={setCreateVariantOpen}
        onSubmit={handleCreateVariant}
        isLoading={creatingVariant}
        isUploading={isUploading}
        attributeDefinitions={variantAttributeDefinitions}
        warehouses={warehouses}
        pendingMediaFiles={pendingMediaFiles}
        onPendingMediaChange={setPendingMediaFiles}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={t('archiveConfirm')}
        description={t('archiveConfirmDescription')}
        onConfirm={handleArchive}
        loading={archiving}
      />

      <ConfirmDialog
        open={deleteVariantId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteVariantId(null);
        }}
        title={t('deleteVariant')}
        description={t('deleteVariantDescription')}
        onConfirm={handleDeleteVariant}
        loading={deletingVariant}
      />
    </div>
  );
}
