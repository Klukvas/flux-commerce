'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { z } from 'zod/v4';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from 'urql';
import { CheckCircle, Loader2 } from 'lucide-react';
import { REQUEST_PASSWORD_RESET_MUTATION } from '@/operations/auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

const forgotSchema = z.object({
  email: z.email('Please enter a valid email'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const locale = useLocale();
  const t = useTranslations('auth');
  const [submitted, setSubmitted] = useState(false);
  const [, executeReset] = useMutation(REQUEST_PASSWORD_RESET_MUTATION);

  const form = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: {
      email: '',
    },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: ForgotFormValues) {
    await executeReset({ email: values.email });
    setSubmitted(true);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">{t('forgotTitle')}</CardTitle>
        <CardDescription>{t('forgotSubtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        {submitted ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-md bg-primary/10 p-6 text-center">
              <CheckCircle className="h-8 w-8 text-primary" />
              <p className="text-sm font-medium">{t('resetSent')}</p>
            </div>
            <Link
              href={`/${locale}/login`}
              className="inline-flex w-full justify-center text-sm font-medium text-primary hover:underline"
            >
              {t('backToLogin')}
            </Link>
          </div>
        ) : (
          <>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('email')}</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('sendResetLink')}...
                    </>
                  ) : (
                    t('sendResetLink')
                  )}
                </Button>
              </form>
            </Form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              <Link
                href={`/${locale}/login`}
                className="font-medium text-primary hover:underline"
              >
                {t('backToLogin')}
              </Link>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
