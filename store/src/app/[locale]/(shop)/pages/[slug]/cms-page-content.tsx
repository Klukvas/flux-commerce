'use client';

import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import { useQuery } from 'urql';
import { useTranslations } from 'next-intl';
import { CONTENT_PAGE_QUERY } from '@/operations/content';
import { Skeleton } from '@/components/ui/skeleton';

interface CmsPageContentProps {
  slug: string;
}

export function CmsPageContent({ slug }: CmsPageContentProps) {
  const t = useTranslations('common');
  const [result] = useQuery({ query: CONTENT_PAGE_QUERY, variables: { slug } });
  const page = result.data?.contentPage;

  const sanitizedBody = useMemo(() => {
    if (!page?.body) return '';
    return DOMPurify.sanitize(page.body, {
      ALLOWED_TAGS: [
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'p',
        'br',
        'hr',
        'ul',
        'ol',
        'li',
        'a',
        'strong',
        'em',
        'b',
        'i',
        'u',
        'blockquote',
        'code',
        'pre',
        'img',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'div',
        'span',
        'figure',
        'figcaption',
      ],
      ALLOWED_ATTR: [
        'href',
        'src',
        'alt',
        'title',
        'class',
        'id',
        'target',
        'rel',
        'width',
        'height',
      ],
    });
  }, [page?.body]);

  if (result.fetching) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-10 w-2/3" />
        <Skeleton className="mb-2 h-4 w-full" />
        <Skeleton className="mb-2 h-4 w-full" />
        <Skeleton className="mb-2 h-4 w-3/4" />
      </div>
    );
  }

  if (result.error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">{t('error')}</h1>
        <p className="mt-2 text-muted-foreground">{result.error.message}</p>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">{t('notFound')}</h1>
        <p className="mt-2 text-muted-foreground">{t('pageNotFoundMessage')}</p>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-3xl font-bold tracking-tight sm:text-4xl">{page.title}</h1>
      <div
        className="prose prose-neutral max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: sanitizedBody }}
      />
    </article>
  );
}
