'use client';

import { use, useCallback, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CONTENT_PAGE_EDIT_QUERY, UPDATE_CONTENT_PAGE_MUTATION } from '@/operations/content-pages';
import { ContentPageForm, type ContentPageFormValues } from '@/components/forms/content-page-form';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

interface ContentPageData {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly status: string;
  readonly seoTitle: string | null;
  readonly seoDescription: string | null;
  readonly publishedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export default function EditContentPagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('contentPages');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const locale = useLocale();

  const [{ data, fetching }] = useQuery({
    query: CONTENT_PAGE_EDIT_QUERY,
    variables: { page: 1, limit: 100 },
  });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_CONTENT_PAGE_MUTATION);

  const contentPage: ContentPageData | undefined = useMemo(
    () => data?.contentPages?.pages?.find((p: ContentPageData) => p.id === id),
    [data, id],
  );

  const handleSubmit = useCallback(
    async (values: ContentPageFormValues) => {
      try {
        const result = await executeUpdate({
          id,
          input: {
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

        toast.success(t('pageUpdated'));
        router.push(`/${locale}/content/pages`);
      } catch {
        toast.error(tCommon('error'));
      }
    },
    [executeUpdate, id, router, locale, t, tCommon],
  );

  useEffect(() => {
    if (!fetching && !contentPage) {
      router.push(`/${locale}/content/pages`);
    }
  }, [fetching, contentPage, router, locale]);

  if (fetching || !contentPage) return <LoadingSkeleton variant="form" />;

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
      <h1 className="text-2xl font-bold">{t('editPage')}</h1>
      <ContentPageForm
        defaultValues={{
          slug: contentPage.slug,
          title: contentPage.title,
          body: contentPage.body,
          status: contentPage.status as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
          seoTitle: contentPage.seoTitle ?? '',
          seoDescription: contentPage.seoDescription ?? '',
        }}
        onSubmit={handleSubmit}
        isLoading={updating}
        isEdit
      />
    </div>
  );
}
