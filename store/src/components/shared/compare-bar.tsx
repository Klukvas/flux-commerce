'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeftRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useCompare } from '@/lib/compare/use-compare';

export function CompareBar() {
  const locale = useLocale();
  const t = useTranslations('compare');
  const { count, clear } = useCompare();

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-background/95 px-6 py-3 shadow-lg backdrop-blur-sm"
        >
          <ArrowLeftRight className="h-4 w-4" />
          <span className="text-sm font-medium">
            {t('floatingBar', { count })}
          </span>
          <Button size="sm" asChild>
            <Link href={`/${locale}/compare`}>{t('compareNow')}</Link>
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={clear}>
            <X className="h-3 w-3" />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
