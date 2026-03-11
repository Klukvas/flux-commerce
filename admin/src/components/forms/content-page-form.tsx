'use client';

import { useRef, useCallback } from 'react';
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const contentPageSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(500),
  body: z.string().min(1),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  seoTitle: z.string().max(200).optional().or(z.literal('')),
  seoDescription: z.string().max(500).optional().or(z.literal('')),
});

export type ContentPageFormValues = z.infer<typeof contentPageSchema>;

const PAGE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

const STATUS_I18N_KEY: Record<string, string> = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
};

interface ContentPageFormProps {
  readonly defaultValues?: Partial<ContentPageFormValues>;
  readonly onSubmit: (values: ContentPageFormValues) => Promise<void>;
  readonly isLoading?: boolean;
  readonly isEdit?: boolean;
}

export function ContentPageForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  isEdit = false,
}: ContentPageFormProps) {
  const t = useTranslations('contentPages');
  const tCommon = useTranslations('common');

  const slugTouched = useRef(Boolean(defaultValues?.slug));
  const toSlug = useCallback(
    (value: string) => slugify(value, { lowercase: true, separator: '-' }),
    [],
  );

  const form = useForm<ContentPageFormValues>({
    resolver: zodResolver(contentPageSchema) as Resolver<ContentPageFormValues>,
    defaultValues: {
      slug: '',
      title: '',
      body: '',
      status: 'DRAFT',
      seoTitle: '',
      seoDescription: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('pageTitle')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  onChange={(e) => {
                    field.onChange(e);
                    if (!isEdit && !slugTouched.current) {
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
                  {...field}
                  disabled={isEdit}
                  onChange={(e) => {
                    field.onChange(e);
                    slugTouched.current = e.target.value !== '';
                  }}
                />
              </FormControl>
              <FormDescription>{t('slugHint')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="body"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('body')}</FormLabel>
              <FormControl>
                <Textarea rows={12} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tCommon('status')}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={tCommon('status')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {PAGE_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {tCommon(STATUS_I18N_KEY[status])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Card>
          <CardHeader>
            <CardTitle>{tCommon('seo')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="seoTitle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('seoTitle')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="seoDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('seoDescription')}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
