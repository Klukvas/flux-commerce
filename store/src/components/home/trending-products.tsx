'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useQuery } from 'urql';
import { HOME_TRENDING_VARIANTS_QUERY } from '@/operations/products';
import { ProductGrid } from '@/components/product/product-grid';
import { ProductGridSkeleton } from '@/components/shared/loading-skeleton';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function TrendingProducts() {
  const locale = useLocale();
  const t = useTranslations('home');

  const [result] = useQuery({ query: HOME_TRENDING_VARIANTS_QUERY, variables: { first: 4 } });
  const variants: CatalogVariant[] =
    result.data?.catalogVariants?.edges?.map(
      (e: { node: CatalogVariant }) => e.node,
    ) ?? [];

  return (
    <section className="bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t('trending')}
            </h2>
            <Link
              href={`/${locale}/catalog`}
              className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-8">
            {result.fetching ? (
              <ProductGridSkeleton count={4} />
            ) : (
              <ProductGrid variants={variants} />
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
