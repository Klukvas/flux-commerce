'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useQuery } from 'urql';
import { COLLECTIONS_QUERY } from '@/operations/collections';
import { Skeleton } from '@/components/ui/skeleton';

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function CollectionsPage() {
  const locale = useLocale();
  const t = useTranslations('nav');

  const [result] = useQuery({ query: COLLECTIONS_QUERY, variables: { first: 50 } });
  const collections = result.data?.collections?.edges?.map(
    (e: { node: { id: string; name: string; slug: string; description: string | null } }) => e.node,
  ) ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-2xl font-bold">{t('collections')}</h1>

      {result.fetching ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : (
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {collections.map(
            (collection: { id: string; name: string; slug: string; description: string | null }) => (
              <motion.div key={collection.id} variants={fadeUp}>
                <Link
                  href={`/${locale}/collections/${collection.slug}`}
                  className="group relative flex h-48 items-end overflow-hidden rounded-lg bg-gradient-to-br from-neutral-100 to-neutral-200 p-6 transition-shadow hover:shadow-lg dark:from-neutral-800 dark:to-neutral-900"
                >
                  <div>
                    <h2 className="text-lg font-semibold transition-colors group-hover:text-primary">
                      {collection.name}
                    </h2>
                    {collection.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {collection.description}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="absolute right-4 top-4 h-5 w-5 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </motion.div>
            ),
          )}
        </motion.div>
      )}
    </div>
  );
}
