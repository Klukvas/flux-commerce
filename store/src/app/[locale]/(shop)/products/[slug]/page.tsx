import type { Metadata } from 'next';
import { createUrqlClient } from '@/lib/graphql/client';
import { PRODUCT_DETAIL_QUERY } from '@/operations/products';
import { ProductDetailContent } from '@/components/product/product-detail-content';

interface ProductPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ sku?: string }>;
}

async function fetchProduct(slug: string) {
  const client = createUrqlClient();
  const result = await client.query(PRODUCT_DETAIL_QUERY, { slug }).toPromise();
  return result.data?.product ?? null;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProduct(slug);

  if (!product) {
    return { title: 'Product Not Found' };
  }

  return {
    title: product.metaTitle || product.name,
    description:
      product.metaDescription ||
      (product.description
        ? product.description.slice(0, 160)
        : `Shop ${product.name} at EFlux Store`),
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { locale, slug } = await params;
  const { sku } = await searchParams;

  return <ProductDetailContent locale={locale} slug={slug} initialSku={sku} />;
}
