'use client';

import { useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { slugify } from 'transliteration';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

const categorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase alphanumeric with hyphens')
    .optional()
    .or(z.literal('')),
  description: z.string().optional(),
  parentId: z.string().optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().default(0),
  metaTitle: z.string().max(255).optional().or(z.literal('')),
  metaDescription: z.string().max(500).optional().or(z.literal('')),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;

interface CategoryFormProps {
  defaultValues?: Partial<CategoryFormValues>;
  onSubmit: (values: CategoryFormValues) => Promise<void>;
  isLoading?: boolean;
  categories?: ReadonlyArray<{ id: string; name: string }>;
}

export function CategoryForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  categories = [],
}: CategoryFormProps) {
  const t = useTranslations('categories');
  const tCommon = useTranslations('common');

  const slugTouched = useRef(Boolean(defaultValues?.slug));
  const toSlug = useCallback(
    (value: string) => slugify(value, { lowercase: true, separator: '-' }),
    [],
  );

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema) as Resolver<CategoryFormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      parentId: '',
      sortOrder: 0,
      metaTitle: '',
      metaDescription: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('categoryName')}</FormLabel>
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
                  placeholder="my-category"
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
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('parentCategory')}</FormLabel>
              <Select
                onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                value={field.value || '__none__'}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('noParent')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none__">{t('noParent')}</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="sortOrder"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tCommon('sortOrder')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-4 border-t pt-4">
          <h3 className="text-sm font-medium">{tCommon('seo')}</h3>

          <FormField
            control={form.control}
            name="metaTitle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tCommon('metaTitle')}</FormLabel>
                <FormControl>
                  <Input maxLength={255} {...field} />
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
                  <Textarea rows={2} maxLength={500} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
