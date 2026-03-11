import type { MetadataRoute } from 'next';
import { Client, fetchExchange } from 'urql';
import { PRODUCTS_QUERY } from '@/operations/products';
import { CATEGORIES_QUERY } from '@/operations/categories';
import { COLLECTIONS_QUERY } from '@/operations/collections';
import { CONTENT_PAGES_QUERY } from '@/operations/content';
import { locales } from '@/lib/i18n/config';

const BASE_URL = 'https://efluxcom.com';
const GRAPHQL_URL = process.env.NEXT_PUBLIC_GRAPHQL_URL ?? 'http://localhost:3000/graphql';
const SITEMAP_BATCH_SIZE = 100;

async function fetchAllProducts(client: Client): Promise<Array<{ slug: string }>> {
  const products: Array<{ slug: string }> = [];
  let cursor: string | undefined;
  let hasNextPage = true;

  while (hasNextPage) {
    const variables: { first: number; status: string; after?: string } = {
      first: SITEMAP_BATCH_SIZE,
      status: 'ACTIVE',
    };
    if (cursor) {
      variables.after = cursor;
    }

    const result = await client.query(PRODUCTS_QUERY, variables).toPromise();

    const edges = result.data?.products?.edges ?? [];
    for (const edge of edges) {
      products.push({ slug: (edge as { node: { slug: string } }).node.slug });
    }

    hasNextPage = result.data?.products?.pageInfo?.hasNextPage ?? false;
    cursor = result.data?.products?.pageInfo?.endCursor ?? undefined;
  }

  return products;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const client = new Client({ url: GRAPHQL_URL, exchanges: [fetchExchange] });

  const [products, categoriesResult, collectionsResult, pagesResult] = await Promise.all([
    fetchAllProducts(client),
    client.query(CATEGORIES_QUERY, {}).toPromise(),
    client.query(COLLECTIONS_QUERY, { first: 100 }).toPromise(),
    client.query(CONTENT_PAGES_QUERY, {}).toPromise(),
  ]);

  const categories = categoriesResult.data?.categories ?? [];
  const collections =
    collectionsResult.data?.collections?.edges?.map((e: { node: { slug: string } }) => e.node) ??
    [];
  const pages = pagesResult.data?.contentPages ?? [];

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    entries.push(
      {
        url: `${BASE_URL}/${locale}`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1,
      },
      {
        url: `${BASE_URL}/${locale}/catalog`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.9,
      },
    );

    for (const product of products) {
      entries.push({
        url: `${BASE_URL}/${locale}/products/${product.slug}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const category of categories) {
      entries.push({
        url: `${BASE_URL}/${locale}/categories/${(category as { slug: string }).slug}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }

    for (const collection of collections) {
      entries.push({
        url: `${BASE_URL}/${locale}/collections/${collection.slug}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }

    for (const page of pages) {
      entries.push({
        url: `${BASE_URL}/${locale}/pages/${(page as { slug: string }).slug}`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.5,
      });
    }
  }

  return entries;
}
