'use client';

import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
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

const DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED_AMOUNT', 'FREE_SHIPPING'] as const;
const DISCOUNT_SCOPES = ['ORDER', 'PRODUCT', 'SHIPPING'] as const;

const discountSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(DISCOUNT_TYPES),
  value: z.coerce.number().int().min(0),
  scope: z.enum(DISCOUNT_SCOPES).optional(),
  minimumOrderAmount: z.coerce.number().int().min(0).optional().or(z.literal('')),
  maximumDiscountAmount: z.coerce.number().int().min(0).optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  isActive: z.boolean().default(false),
});

export type DiscountFormValues = z.infer<typeof discountSchema>;

interface DiscountFormProps {
  readonly defaultValues?: Partial<DiscountFormValues>;
  readonly onSubmit: (values: DiscountFormValues) => Promise<void>;
  readonly isLoading?: boolean;
  readonly isEdit?: boolean;
}

export function DiscountForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  isEdit = false,
}: DiscountFormProps) {
  const t = useTranslations('discounts');
  const tCommon = useTranslations('common');

  const form = useForm<DiscountFormValues>({
    resolver: zodResolver(discountSchema) as Resolver<DiscountFormValues>,
    defaultValues: {
      name: '',
      type: 'PERCENTAGE',
      value: 0,
      scope: undefined,
      minimumOrderAmount: '',
      maximumDiscountAmount: undefined,
      startsAt: '',
      endsAt: '',
      isActive: false,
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
              <FormLabel>{t('name')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('type')}</FormLabel>
              <Select
                onValueChange={field.onChange}
                defaultValue={field.value}
                disabled={isEdit}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">{t('percentage')}</SelectItem>
                  <SelectItem value="FIXED_AMOUNT">{t('fixedAmount')}</SelectItem>
                  <SelectItem value="FREE_SHIPPING">{t('freeShipping')}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="value"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('value')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="scope"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('scope')}</FormLabel>
              <Select
                onValueChange={field.onChange}
                defaultValue={field.value ?? ''}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="">&mdash;</SelectItem>
                  <SelectItem value="ORDER">{t('scopeOrder')}</SelectItem>
                  <SelectItem value="PRODUCT">{t('scopeProduct')}</SelectItem>
                  <SelectItem value="SHIPPING">{t('scopeShipping')}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="minimumOrderAmount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('minimumOrderAmount')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="maximumDiscountAmount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('maximumDiscountAmount')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="startsAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('startsAt')}</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="endsAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('endsAt')}</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">{t('isActive')}</FormLabel>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
