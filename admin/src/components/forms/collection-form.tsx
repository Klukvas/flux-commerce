'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { useQuery } from 'urql';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { slugify } from 'transliteration';
import { Plus, Search, X, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PRODUCTS_QUERY } from '@/operations/products';

const collectionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase alphanumeric with hyphens')
    .optional()
    .or(z.literal('')),
  description: z.string().optional(),
});

export type CollectionFormValues = z.infer<typeof collectionSchema>;

export interface SelectedProduct {
  readonly id: string;
  readonly name: string;
  readonly sku?: string;
}

interface CollectionFormProps {
  defaultValues?: Partial<CollectionFormValues>;
  onSubmit: (values: CollectionFormValues, productIds: readonly string[]) => Promise<void>;
  isLoading?: boolean;
  showProductPicker?: boolean;
}

export function CollectionForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  showProductPicker = false,
}: CollectionFormProps) {
  const t = useTranslations('collections');
  const tCommon = useTranslations('common');

  const [selectedProducts, setSelectedProducts] = useState<readonly SelectedProduct[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const slugTouched = useRef(Boolean(defaultValues?.slug));
  const toSlug = useCallback(
    (value: string) => slugify(value, { lowercase: true, separator: '-' }),
    [],
  );

  const form = useForm<CollectionFormValues>({
    resolver: zodResolver(collectionSchema) as Resolver<CollectionFormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      ...defaultValues,
    },
  });

  const [{ data: searchData, fetching: searching }] = useQuery({
    query: PRODUCTS_QUERY,
    variables: { first: 20, filter: searchTerm ? { search: searchTerm } : undefined },
    pause: !dialogOpen,
  });

  const selectedIds = useMemo(() => new Set(selectedProducts.map((p) => p.id)), [selectedProducts]);

  const searchResults = useMemo(() => {
    const edges = searchData?.products?.edges ?? [];
    return edges
      .map((e: { node: { id: string; name: string; variants: Array<{ sku: string }> } }) => e.node)
      .filter((p: { id: string }) => !selectedIds.has(p.id));
  }, [searchData, selectedIds]);

  function handleAddProduct(product: {
    id: string;
    name: string;
    variants: Array<{ sku: string }>;
  }) {
    setSelectedProducts((prev) => [
      ...prev,
      { id: product.id, name: product.name, sku: product.variants[0]?.sku },
    ]);
  }

  function handleRemoveProduct(id: string) {
    setSelectedProducts((prev) => prev.filter((p) => p.id !== id));
  }

  function handleFormSubmit(values: CollectionFormValues) {
    return onSubmit(
      values,
      selectedProducts.map((p) => p.id),
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('collectionName')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        if (!slugTouched.current) {
                          form.setValue('slug', toSlug(e.target.value));
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('slug')}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="my-collection"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        slugTouched.current = e.target.value !== '';
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('description')}</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {showProductPicker && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('products')}</CardTitle>
              <Button type="button" size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                {t('addProduct')}
              </Button>
            </CardHeader>
            <CardContent>
              {selectedProducts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noProducts')}</p>
              ) : (
                <div className="space-y-2">
                  {selectedProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium">{product.name}</p>
                        {product.sku && (
                          <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveProduct(product.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>

      {showProductPicker && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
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
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddProduct(product)}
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
      )}
    </Form>
  );
}
