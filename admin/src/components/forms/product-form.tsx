'use client';

import { useRef, useState, useCallback } from 'react';
import { slugify } from 'transliteration';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

const productSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase alphanumeric with hyphens')
    .optional()
    .or(z.literal('')),
  description: z.string().optional(),
  shortDescription: z.string().max(500).optional(),
  metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(500).optional(),
  categoryIds: z.array(z.string()).optional(),
  assignedAttributes: z
    .array(
      z.object({
        definitionId: z.string(),
        isRequired: z.boolean(),
      }),
    )
    .optional(),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export interface ProductAttributeDefinition {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly type: string;
  readonly options: ReadonlyArray<{
    readonly id: string;
    readonly value: string;
    readonly label: string;
  }>;
}

export interface CategorySelectItem {
  readonly id: string;
  readonly name: string;
  readonly parentName?: string;
}

interface ProductFormProps {
  defaultValues?: Partial<ProductFormValues>;
  onSubmit: (values: ProductFormValues) => Promise<void>;
  isLoading?: boolean;
  attributeDefinitions?: ReadonlyArray<ProductAttributeDefinition>;
  categories?: ReadonlyArray<CategorySelectItem>;
  productId?: string;
}

export function ProductForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  attributeDefinitions = [],
  categories = [],
  productId,
}: ProductFormProps) {
  const t = useTranslations('products');
  const tCommon = useTranslations('common');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [categoryPopoverOpen, setCategoryPopoverOpen] = useState(false);
  const slugTouched = useRef(!!defaultValues?.slug);

  const toSlug = useCallback(
    (value: string) => slugify(value, { lowercase: true, separator: '-' }),
    [],
  );

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as Resolver<ProductFormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      shortDescription: '',
      metaTitle: '',
      metaDescription: '',
      categoryIds: [],
      assignedAttributes: [],
      ...defaultValues,
    },
  });

  const assignedAttributes = form.watch('assignedAttributes') ?? [];

  const toggleAttribute = (definitionId: string) => {
    const current = form.getValues('assignedAttributes') ?? [];
    const exists = current.some((a) => a.definitionId === definitionId);
    const next = exists
      ? current.filter((a) => a.definitionId !== definitionId)
      : [...current, { definitionId, isRequired: false }];
    form.setValue('assignedAttributes', next, { shouldDirty: true });
  };

  const removeAttribute = (definitionId: string) => {
    const current = form.getValues('assignedAttributes') ?? [];
    form.setValue(
      'assignedAttributes',
      current.filter((a) => a.definitionId !== definitionId),
      { shouldDirty: true },
    );
  };

  const setRequired = (definitionId: string, checked: boolean) => {
    const current = form.getValues('assignedAttributes') ?? [];
    form.setValue(
      'assignedAttributes',
      current.map((a) => (a.definitionId === definitionId ? { ...a, isRequired: checked } : a)),
      { shouldDirty: true },
    );
  };

  const getDefinition = (definitionId: string) =>
    attributeDefinitions.find((d) => d.id === definitionId);

  const selectedCategoryIds = form.watch('categoryIds') ?? [];

  const toggleCategory = (id: string) => {
    const current = form.getValues('categoryIds') ?? [];
    const next = current.includes(id) ? current.filter((cid) => cid !== id) : [...current, id];
    form.setValue('categoryIds', next, { shouldDirty: true });
  };

  const removeCategory = (id: string) => {
    const current = form.getValues('categoryIds') ?? [];
    form.setValue(
      'categoryIds',
      current.filter((cid) => cid !== id),
      { shouldDirty: true },
    );
  };

  const getCategoryLabel = (id: string) => {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return id;
    return cat.parentName ? `${cat.parentName} > ${cat.name}` : cat.name;
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {productId && (
              <div className="space-y-2">
                <label className="text-sm font-medium">ID</label>
                <Input value={productId} disabled className="bg-muted font-mono text-xs" />
              </div>
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('productName')}</FormLabel>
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
                  <FormLabel>{t('slug')}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="my-product"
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
                  <FormLabel>{t('description')}</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="shortDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('shortDescription')}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {categories.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t('categories')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={categoryPopoverOpen}
                    className="w-full justify-between"
                  >
                    {t('selectCategories')}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command>
                    <CommandInput placeholder={t('selectCategories')} />
                    <CommandList>
                      <CommandEmpty>{t('noCategoriesFound')}</CommandEmpty>
                      <CommandGroup>
                        {categories.map((cat) => {
                          const label = cat.parentName
                            ? `${cat.parentName} > ${cat.name}`
                            : cat.name;
                          const isSelected = selectedCategoryIds.includes(cat.id);
                          return (
                            <CommandItem
                              key={cat.id}
                              value={label}
                              onSelect={() => toggleCategory(cat.id)}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  isSelected ? 'opacity-100' : 'opacity-0',
                                )}
                              />
                              {label}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {selectedCategoryIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedCategoryIds.map((id) => (
                    <Badge key={id} variant="secondary" className="gap-1">
                      {getCategoryLabel(id)}
                      <button
                        type="button"
                        className="ml-1 rounded-full outline-none hover:bg-muted"
                        onClick={() => removeCategory(id)}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {attributeDefinitions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t('attributes')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={popoverOpen}
                    className="w-full justify-between"
                  >
                    {t('selectAttributes')}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command>
                    <CommandInput placeholder={t('selectAttributes')} />
                    <CommandList>
                      <CommandEmpty>{t('noAttributesFound')}</CommandEmpty>
                      <CommandGroup>
                        {attributeDefinitions.map((def) => {
                          const isSelected = assignedAttributes.some(
                            (a) => a.definitionId === def.id,
                          );
                          return (
                            <CommandItem
                              key={def.id}
                              value={def.name}
                              onSelect={() => toggleAttribute(def.id)}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  isSelected ? 'opacity-100' : 'opacity-0',
                                )}
                              />
                              {def.name}
                              <Badge variant="outline" className="ml-auto">
                                {def.type}
                              </Badge>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {assignedAttributes.length > 0 && (
                <div className="space-y-2">
                  {assignedAttributes.map((attr) => {
                    const def = getDefinition(attr.definitionId);
                    if (!def) return null;
                    return (
                      <div
                        key={attr.definitionId}
                        className="flex items-center justify-between rounded-lg border p-3"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{def.name}</span>
                          <Badge variant="outline">{def.type}</Badge>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 text-sm">
                            <Switch
                              checked={attr.isRequired}
                              onCheckedChange={(checked) => setRequired(attr.definitionId, checked)}
                            />
                            {t('required')}
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => removeAttribute(attr.definitionId)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{tCommon('seo')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="metaTitle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('metaTitle')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="metaDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('metaDescription')}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
