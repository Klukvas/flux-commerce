import { CONTENT_PAGE_QUERY } from '@/operations/content';
import { Client, fetchExchange } from 'urql';
import { CmsPageContent } from './cms-page-content';

const GRAPHQL_URL = process.env.NEXT_PUBLIC_GRAPHQL_URL ?? 'http://localhost:3000/graphql';

async function fetchContentPage(slug: string) {
  const client = new Client({ url: GRAPHQL_URL, exchanges: [fetchExchange] });
  const result = await client.query(CONTENT_PAGE_QUERY, { slug }).toPromise();
  return result.data?.contentPage ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await fetchContentPage(slug);
  if (!page) return { title: 'Page Not Found' };
  return {
    title: page.metaTitle ?? page.title,
    description: page.metaDescription ?? '',
  };
}

export default async function CmsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CmsPageContent slug={slug} />;
}
