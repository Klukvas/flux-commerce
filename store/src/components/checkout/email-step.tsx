'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from 'urql';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { SET_CHECKOUT_EMAIL_MUTATION } from '@/operations/checkout';

const emailSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email address'),
});

type EmailFormValues = z.infer<typeof emailSchema>;

interface EmailStepProps {
  readonly checkoutId: string;
  readonly defaultEmail?: string;
  readonly onComplete: () => void;
}

export function EmailStep({ checkoutId, defaultEmail, onComplete }: EmailStepProps) {
  const t = useTranslations('checkout');
  const [, executeSetEmail] = useMutation(SET_CHECKOUT_EMAIL_MUTATION);

  const form = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      email: defaultEmail ?? '',
    },
  });

  const onSubmit = async (values: EmailFormValues) => {
    const result = await executeSetEmail({
      checkoutId,
      email: values.email,
    });

    const data = result.data?.setCheckoutEmail;
    if (data?.__typename === 'Checkout') {
      onComplete();
    } else {
      toast.error(data?.message ?? 'Failed to set email');
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('email')}</FormLabel>
              <FormControl>
                <Input type="email" placeholder="you@example.com" autoComplete="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t('next')}
        </Button>
      </form>
    </Form>
  );
}
