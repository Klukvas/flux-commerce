'use client';

import { useTranslations } from 'next-intl';
import { Check, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface Readiness {
  readonly hasVariant: boolean;
  readonly hasPrice: boolean;
  readonly hasMedia: boolean;
}

interface ReadinessChecklistProps {
  readonly readiness: Readiness;
}

export function ReadinessChecklist({ readiness }: ReadinessChecklistProps) {
  const t = useTranslations('products');

  const items = [
    { key: 'checklistVariant', done: readiness.hasVariant },
    { key: 'checklistPrice', done: readiness.hasPrice },
    { key: 'checklistMedia', done: readiness.hasMedia },
  ] as const;

  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-sm font-medium mb-2">{t('readinessChecklist')}</p>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-2 text-sm">
              {item.done ? (
                <Check className="h-4 w-4 text-green-600" />
              ) : (
                <X className="h-4 w-4 text-muted-foreground" />
              )}
              {t(item.key)}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
