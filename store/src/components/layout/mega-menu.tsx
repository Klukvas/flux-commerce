'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from 'urql';
import { CATEGORIES_QUERY } from '@/operations/categories';
import { cn } from '@/lib/utils';

export function MegaMenu() {
  const locale = useLocale();
  const t = useTranslations('nav');
  const [open, setOpen] = useState(false);

  const [categoriesResult] = useQuery({ query: CATEGORIES_QUERY });
  const categories = categoriesResult.data?.categories ?? [];

  // Only show root categories (no parentId)
  const rootCategories = categories.filter(
    (c: { parentId: string | null }) => !c.parentId,
  );

  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        className={cn(
          'flex items-center gap-1 text-sm font-medium transition-colors hover:text-foreground',
          open ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {t('categories')}
        <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && rootCategories.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full z-50 mt-2 w-[480px] rounded-lg border bg-popover p-4 shadow-lg"
          >
            <div className="grid grid-cols-2 gap-4">
              {rootCategories.map(
                (category: {
                  id: string;
                  name: string;
                  slug: string;
                  children?: Array<{ id: string; name: string; slug: string }>;
                }) => (
                  <div key={category.id}>
                    <Link
                      href={`/${locale}/categories/${category.slug}`}
                      className="text-sm font-semibold hover:text-primary"
                      onClick={() => setOpen(false)}
                    >
                      {category.name}
                    </Link>
                    {category.children && category.children.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {category.children.map((child) => (
                          <li key={child.id}>
                            <Link
                              href={`/${locale}/categories/${child.slug}`}
                              className="text-sm text-muted-foreground hover:text-foreground"
                              onClick={() => setOpen(false)}
                            >
                              {child.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ),
              )}
            </div>
            <div className="mt-4 border-t pt-3">
              <Link
                href={`/${locale}/catalog`}
                className="text-sm font-medium text-primary hover:underline"
                onClick={() => setOpen(false)}
              >
                {t('catalog')} &rarr;
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
