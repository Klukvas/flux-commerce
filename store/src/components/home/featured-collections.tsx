'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useQuery } from 'urql';
import { COLLECTIONS_QUERY } from '@/operations/collections';

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function FeaturedCollections() {
  const locale = useLocale();
  const t = useTranslations('home');

  const [result] = useQuery({ query: COLLECTIONS_QUERY, variables: { first: 4 } });
  const collections = result.data?.collections?.edges?.map(
    (e: { node: { id: string; name: string; slug: string; description: string } }) => e.node,
  ) ?? [];

  if (collections.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t('featuredCollections')}
        </h2>
        <Link
          href={`/${locale}/collections`}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <motion.div
        variants={stagger}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {collections.map((collection: { id: string; name: string; slug: string; description: string }) => (
          <motion.div key={collection.id} variants={fadeUp}>
            <Link
              href={`/${locale}/collections/${collection.slug}`}
              className="group relative flex h-48 items-end overflow-hidden rounded-lg bg-gradient-to-br from-neutral-100 to-neutral-200 p-6 dark:from-neutral-800 dark:to-neutral-900"
            >
              <div className="relative z-10">
                <h3 className="text-lg font-semibold transition-colors group-hover:text-primary">
                  {collection.name}
                </h3>
                {collection.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {collection.description}
                  </p>
                )}
              </div>
              <div className="absolute right-4 top-4 opacity-0 transition-opacity group-hover:opacity-100">
                <ArrowRight className="h-5 w-5" />
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
