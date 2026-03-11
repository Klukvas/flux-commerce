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

const couponSchema = z.object({
  code: z.string().min(1).max(50),
  discountId: z.string().min(1),
  usageLimit: z.coerce.number().int().min(1).optional().or(z.literal('')),
  usageLimitPerCustomer: z.coerce.number().int().min(1).optional(),
  isActive: z.boolean().default(false),
});

export type CouponFormValues = z.infer<typeof couponSchema>;

interface CouponFormProps {
  readonly defaultValues?: Partial<CouponFormValues>;
  readonly onSubmit: (values: CouponFormValues) => Promise<void>;
  readonly isLoading?: boolean;
  readonly discounts: ReadonlyArray<{ id: string; name: string }>;
}

export function CouponForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  discounts,
}: CouponFormProps) {
  const t = useTranslations('coupons');
  const tCommon = useTranslations('common');

  const form = useForm<CouponFormValues>({
    resolver: zodResolver(couponSchema) as Resolver<CouponFormValues>,
    defaultValues: {
      code: '',
      discountId: '',
      usageLimit: '',
      usageLimitPerCustomer: undefined,
      isActive: false,
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('couponCode')}</FormLabel>
              <FormControl>
                <Input placeholder={t('codePlaceholder')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="discountId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('discount')}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('selectDiscount')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {discounts.map((discount) => (
                    <SelectItem key={discount.id} value={discount.id}>
                      {discount.name}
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
          name="usageLimit"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('usageLimit')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="usageLimitPerCustomer"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('usageLimitPerCustomer')}</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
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
