import type { Metadata } from 'next';
import { createUrqlClient } from '@/lib/graphql/client';
import { CATEGORY_QUERY } from '@/operations/categories';
import { CategoryPageContent } from './category-page-content';

interface CategoryPageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const client = createUrqlClient();
  const result = await client.query(CATEGORY_QUERY, { slug }).toPromise();
  const category = result.data?.category;

  if (!category) {
    return { title: 'Category Not Found' };
  }

  return {
    title: category.metaTitle ?? category.name,
    description: category.metaDescription ?? category.description ?? undefined,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const client = createUrqlClient();
  const result = await client.query(CATEGORY_QUERY, { slug }).toPromise();
  const category = result.data?.category;

  if (!category) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">Category Not Found</h1>
      </div>
    );
  }

  return <CategoryPageContent categorySlug={category.slug ?? slug} categoryName={category.name} />;
}
