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
import { SEARCH_VARIANTS_QUERY } from '@/operations/inventory';

const bundleSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase alphanumeric with hyphens')
    .optional()
    .or(z.literal('')),
  description: z.string().optional(),
});

export type BundleFormValues = z.infer<typeof bundleSchema>;

export interface BundleVariantItem {
  readonly variantId: string;
  readonly variantName: string;
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
}

export interface BundlePriceItem {
  readonly currencyCode: string;
  readonly amount: number;
}

interface PriceRow extends BundlePriceItem {
  readonly _key: number;
}

interface BundleFormProps {
  defaultValues?: Partial<BundleFormValues>;
  initialItems?: readonly BundleVariantItem[];
  initialPrices?: readonly BundlePriceItem[];
  onSubmit: (
    values: BundleFormValues,
    items: readonly BundleVariantItem[],
    prices: readonly BundlePriceItem[],
  ) => Promise<void>;
  isLoading?: boolean;
}

export function BundleForm({
  defaultValues,
  initialItems = [],
  initialPrices = [],
  onSubmit,
  isLoading = false,
}: BundleFormProps) {
  const t = useTranslations('bundles');
  const tCommon = useTranslations('common');

  const [items, setItems] = useState<readonly BundleVariantItem[]>(initialItems);
  const priceKeyRef = useRef(initialPrices.length);
  const [prices, setPrices] = useState<readonly PriceRow[]>(
    initialPrices.length > 0
      ? initialPrices.map((p, i) => ({ ...p, _key: i }))
      : [{ currencyCode: 'UAH', amount: 0, _key: 0 }],
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const slugTouched = useRef(Boolean(defaultValues?.slug));
  const toSlug = useCallback(
    (value: string) => slugify(value, { lowercase: true, separator: '-' }),
    [],
  );

  const form = useForm<BundleFormValues>({
    resolver: zodResolver(bundleSchema) as Resolver<BundleFormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      ...defaultValues,
    },
  });

  const [{ data: searchData, fetching: searching }] = useQuery({
    query: SEARCH_VARIANTS_QUERY,
    variables: { query: searchTerm, limit: 20 },
    pause: !dialogOpen || !searchTerm,
  });

  const selectedVariantIds = useMemo(() => new Set(items.map((i) => i.variantId)), [items]);

  const searchResults = useMemo(() => {
    const variants = searchData?.searchVariants ?? [];
    return variants.filter((v: { id: string }) => !selectedVariantIds.has(v.id));
  }, [searchData, selectedVariantIds]);

  function handleAddVariant(variant: {
    id: string;
    name: string;
    sku: string;
    productName: string;
  }) {
    setItems((prev) => [
      ...prev,
      {
        variantId: variant.id,
        variantName: variant.name,
        sku: variant.sku,
        productName: variant.productName,
        quantity: 1,
      },
    ]);
  }

  function handleRemoveItem(variantId: string) {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }

  function handleQuantityChange(variantId: string, quantity: number) {
    setItems((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.max(1, quantity) } : i)),
    );
  }

  function handlePriceChange(key: number, field: 'currencyCode' | 'amount', value: string) {
    setPrices((prev) =>
      prev.map((p) => {
        if (p._key !== key) return p;
        if (field === 'amount') {
          const cents = Math.round(parseFloat(value || '0') * 100);
          return { ...p, amount: isNaN(cents) ? 0 : cents };
        }
        return { ...p, [field]: value };
      }),
    );
  }

  function handleAddPrice() {
    priceKeyRef.current += 1;
    setPrices((prev) => [...prev, { currencyCode: 'USD', amount: 0, _key: priceKeyRef.current }]);
  }

  function handleRemovePrice(key: number) {
    setPrices((prev) => prev.filter((p) => p._key !== key));
  }

  function handleFormSubmit(values: BundleFormValues) {
    const cleanPrices: readonly BundlePriceItem[] = prices.map(({ currencyCode, amount }) => ({
      currencyCode,
      amount,
    }));
    return onSubmit(values, items, cleanPrices);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('details')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('bundleName')}</FormLabel>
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
                      placeholder="my-bundle"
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

        {/* Items Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t('items')}</CardTitle>
            <Button type="button" size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('addItem')}
            </Button>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noItems')}</p>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between rounded-md border px-3 py-2"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.variantName} &middot; SKU: {item.sku}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (!isNaN(parsed)) {
                            handleQuantityChange(item.variantId, parsed);
                          }
                        }}
                        className="w-20 h-8"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveItem(item.variantId)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Prices Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t('prices')}</CardTitle>
            <Button type="button" size="sm" variant="outline" onClick={handleAddPrice}>
              <Plus className="mr-2 h-4 w-4" />
              {t('addPrice')}
            </Button>
          </CardHeader>
          <CardContent>
            {prices.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noPrices')}</p>
            ) : (
              <div className="space-y-2">
                {prices.map((price) => (
                  <div key={price._key} className="flex items-center gap-2">
                    <Input
                      value={price.currencyCode}
                      onChange={(e) =>
                        handlePriceChange(price._key, 'currencyCode', e.target.value)
                      }
                      className="w-24"
                      placeholder="UAH"
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={(price.amount / 100).toFixed(2)}
                      onChange={(e) => handlePriceChange(price._key, 'amount', e.target.value)}
                      className="flex-1"
                      placeholder="0.00"
                    />
                    {prices.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemovePrice(price._key)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>

      {/* Variant Search Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('addItem')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t('searchVariants')}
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
              ) : !searchTerm ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {t('searchVariantsHint')}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {tCommon('noResults')}
                </div>
              ) : (
                searchResults.map(
                  (variant: { id: string; name: string; sku: string; productName: string }) => (
                    <div
                      key={variant.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium">{variant.productName}</p>
                        <p className="text-xs text-muted-foreground">
                          {variant.name} &middot; SKU: {variant.sku}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleAddVariant(variant)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        {t('addItem')}
                      </Button>
                    </div>
                  ),
                )
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Form>
  );
}
