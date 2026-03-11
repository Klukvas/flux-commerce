'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CREATE_CONTENT_PAGE_MUTATION } from '@/operations/content-pages';
import {
  ContentPageForm,
  type ContentPageFormValues,
} from '@/components/forms/content-page-form';

export default function NewContentPagePage() {
  const t = useTranslations('contentPages');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const locale = useLocale();

  const [{ fetching }, executeCreate] = useMutation(CREATE_CONTENT_PAGE_MUTATION);

  const handleSubmit = useCallback(
    async (values: ContentPageFormValues) => {
      try {
        const result = await executeCreate({
          input: {
            slug: values.slug,
            title: values.title,
            body: values.body,
            status: values.status,
            seoTitle: values.seoTitle || undefined,
            seoDescription: values.seoDescription || undefined,
          },
        });

        if (result.error) {
          toast.error(result.error.message);
          return;
        }

        toast.success(t('pageCreated'));
        router.push(`/${locale}/content/pages`);
      } catch {
        toast.error(tCommon('error'));
      }
    },
    [executeCreate, router, locale, t, tCommon],
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/content/pages`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('title')}
          </Link>
        </Button>
      </div>
      <h1 className="text-2xl font-bold">{t('newPage')}</h1>
      <ContentPageForm onSubmit={handleSubmit} isLoading={fetching} />
    </div>
  );
}
