import type { Metadata } from 'next';
import { createUrqlClient } from '@/lib/graphql/client';
import { COLLECTION_QUERY } from '@/operations/collections';
import { CollectionPageContent } from './collection-page-content';

interface CollectionPageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const client = createUrqlClient();
  const result = await client.query(COLLECTION_QUERY, { slug }).toPromise();
  const collection = result.data?.collection;

  if (!collection) {
    return { title: 'Collection Not Found' };
  }

  return {
    title: collection.metaTitle ?? collection.name,
    description: collection.metaDescription ?? collection.description ?? undefined,
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const client = createUrqlClient();
  const result = await client.query(COLLECTION_QUERY, { slug }).toPromise();
  const collection = result.data?.collection;

  if (!collection) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">Collection Not Found</h1>
      </div>
    );
  }

  return (
    <CollectionPageContent
      collectionSlug={collection.slug ?? slug}
      collectionName={collection.name}
    />
  );
}
