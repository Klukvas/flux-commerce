'use client';

import { use, useEffect, useState, useMemo } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  COLLECTION_QUERY,
  COLLECTION_BY_ID_QUERY,
  UPDATE_COLLECTION_MUTATION,
  ADD_PRODUCT_TO_COLLECTION,
  REMOVE_PRODUCT_FROM_COLLECTION,
} from '@/operations/collections';
import { PRODUCTS_QUERY } from '@/operations/products';
import { CollectionForm, type CollectionFormValues } from '@/components/forms/collection-form';
import { handleMutationResult } from '@/lib/utils/result';
import { formatMoney } from '@/lib/utils/format-money';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface CollectionProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: string;
  readonly media: ReadonlyArray<{
    readonly id: string;
    readonly url: string;
    readonly altText?: string | null;
  }>;
  readonly variants: ReadonlyArray<{
    readonly id: string;
    readonly sku: string;
    readonly prices: ReadonlyArray<{
      readonly amount: number;
      readonly currencyCode: string;
    }>;
  }>;
  readonly priceRange?: {
    readonly min: { readonly amount: number; readonly currency: string };
    readonly max: { readonly amount: number; readonly currency: string };
  } | null;
}

export default function EditCollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const t = useTranslations('collections');
  const tCommon = useTranslations('common');
  const tProducts = useTranslations('products');
  const router = useRouter();
  const locale = useLocale();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [removeProductId, setRemoveProductId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch collection by slug (for form)
  const [{ data, fetching }] = useQuery({
    query: COLLECTION_QUERY,
    variables: { slug },
  });

  const collection = data?.collection;

  // Fetch collection with products by id
  const [{ data: productsData, fetching: fetchingProducts }, refetchProducts] = useQuery({
    query: COLLECTION_BY_ID_QUERY,
    variables: { id: collection?.id ?? '' },
    pause: !collection?.id,
  });

  const collectionWithProducts = productsData?.collectionById;
  const products: readonly CollectionProduct[] = collectionWithProducts?.products ?? [];

  // Mutations
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_COLLECTION_MUTATION);
  const [{ fetching: adding }, executeAdd] = useMutation(ADD_PRODUCT_TO_COLLECTION);
  const [{ fetching: removing }, executeRemove] = useMutation(REMOVE_PRODUCT_FROM_COLLECTION);

  // Search products for the add dialog
  const [{ data: searchData, fetching: searching }] = useQuery({
    query: PRODUCTS_QUERY,
    variables: { first: 20, filter: searchTerm ? { search: searchTerm } : undefined },
    pause: !addDialogOpen,
  });

  const existingProductIds = useMemo(() => new Set(products.map((p) => p.id)), [products]);

  const searchResults = useMemo(() => {
    const edges = searchData?.products?.edges ?? [];
    return edges
      .map(
        (e: {
          node: {
            id: string;
            name: string;
            slug: string;
            status: string;
            variants: Array<{ sku: string }>;
          };
        }) => e.node,
      )
      .filter((p: { id: string }) => !existingProductIds.has(p.id));
  }, [searchData, existingProductIds]);

  async function handleSubmit(values: CollectionFormValues, _productIds: readonly string[]) {
    if (!collection) return;

    const result = await executeUpdate({
      id: collection.id,
      input: {
        name: values.name,
        description: values.description || undefined,
      },
    });

    handleMutationResult(result.data?.updateCollection, {
      successType: 'UpdateCollectionSuccess',
      successMessage: t('collectionUpdated'),
    });
  }

  async function handleAddProduct(productId: string) {
    if (!collection) return;

    const result = await executeAdd({
      collectionId: collection.id,
      productId,
    });

    handleMutationResult(result.data?.addProductToCollection, {
      successType: 'AddProductToCollectionSuccess',
      successMessage: t('productAdded'),
      onSuccess: () => {
        refetchProducts({ requestPolicy: 'network-only' });
      },
    });
  }

  async function handleRemoveProduct() {
    if (!collection || !removeProductId) return;

    const result = await executeRemove({
      collectionId: collection.id,
      productId: removeProductId,
    });

    handleMutationResult(result.data?.removeProductFromCollection, {
      successType: 'RemoveProductFromCollectionSuccess',
      successMessage: t('productRemoved'),
      onSuccess: () => {
        setRemoveProductId(null);
        refetchProducts({ requestPolicy: 'network-only' });
      },
    });
  }

  useEffect(() => {
    if (!fetching && !collection) {
      router.push(`/${locale}/collections`);
    }
  }, [fetching, collection, router, locale]);

  if (fetching || !collection) return <LoadingSkeleton variant="form" />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/collections`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('title')}
          </Link>
        </Button>
      </div>
      <h1 className="text-2xl font-bold">{collection.name}</h1>

      {/* Collection Form */}
      <CollectionForm
        key={collection.updatedAt}
        defaultValues={{
          name: collection.name,
          slug: collection.slug,
          description: collection.description ?? '',
        }}
        onSubmit={handleSubmit}
        isLoading={updating}
      />

      {/* Products Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t('products')}</CardTitle>
          <Button size="sm" onClick={() => setAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('addProduct')}
          </Button>
        </CardHeader>
        <CardContent>
          {fetchingProducts ? (
            <LoadingSkeleton variant="table" />
          ) : products.length === 0 ? (
            <EmptyState title={t('noProducts')} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12" />
                  <TableHead>{tProducts('productName')}</TableHead>
                  <TableHead>{tCommon('status')}</TableHead>
                  <TableHead>{tProducts('price')}</TableHead>
                  <TableHead className="w-16 text-right pr-4">{tCommon('actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const thumbnail = product.media[0];
                  const priceRange = product.priceRange;

                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        {thumbnail ? (
                          <img
                            src={thumbnail.url}
                            alt={thumbnail.altText ?? product.name}
                            className="h-10 w-10 rounded object-cover"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded bg-muted" />
                        )}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/${locale}/products/${product.id}`}
                          className="font-medium hover:underline"
                        >
                          {product.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={product.status} />
                      </TableCell>
                      <TableCell>
                        {priceRange
                          ? priceRange.min.amount === priceRange.max.amount
                            ? formatMoney(priceRange.min.amount, priceRange.min.currency)
                            : `${formatMoney(priceRange.min.amount, priceRange.min.currency)} – ${formatMoney(priceRange.max.amount, priceRange.max.currency)}`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setRemoveProductId(product.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Product Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('addProduct')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t('searchProducts')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setSearchTerm('')}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto space-y-1">
              {searching ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {tCommon('loading')}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {tCommon('noResults')}
                </div>
              ) : (
                searchResults.map(
                  (product: { id: string; name: string; variants: Array<{ sku: string }> }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium">{product.name}</p>
                        {product.variants[0]?.sku && (
                          <p className="text-xs text-muted-foreground">
                            SKU: {product.variants[0].sku}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={adding}
                        onClick={() => handleAddProduct(product.id)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        {tCommon('create')}
                      </Button>
                    </div>
                  ),
                )
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Remove Product Confirm */}
      <ConfirmDialog
        open={!!removeProductId}
        onOpenChange={(open) => !open && setRemoveProductId(null)}
        title={t('removeProduct')}
        description={t('removeProductDescription')}
        loading={removing}
        onConfirm={handleRemoveProduct}
      />
    </div>
  );
}
