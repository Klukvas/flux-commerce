'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface SectionConfig {
  readonly key: string;
  readonly stepCount: number;
}

interface GroupConfig {
  readonly key: string;
  readonly sections: readonly SectionConfig[];
}

const GROUPS: readonly GroupConfig[] = [
  {
    key: 'catalog',
    sections: [
      { key: 'categories', stepCount: 6 },
      { key: 'attributes', stepCount: 6 },
      { key: 'products', stepCount: 6 },
      { key: 'variants', stepCount: 6 },
      { key: 'media', stepCount: 6 },
      { key: 'collections', stepCount: 6 },
    ],
  },
  {
    key: 'sales',
    sections: [
      { key: 'orders', stepCount: 5 },
      { key: 'payments', stepCount: 5 },
      { key: 'returns', stepCount: 5 },
    ],
  },
  {
    key: 'inventory',
    sections: [
      { key: 'inventoryMgmt', stepCount: 5 },
      { key: 'warehouses', stepCount: 4 },
    ],
  },
  {
    key: 'pricing',
    sections: [
      { key: 'currencies', stepCount: 4 },
      { key: 'priceLists', stepCount: 5 },
      { key: 'discounts', stepCount: 5 },
      { key: 'coupons', stepCount: 4 },
      { key: 'tax', stepCount: 5 },
    ],
  },
  {
    key: 'shipping',
    sections: [
      { key: 'shippingZones', stepCount: 5 },
      { key: 'carriers', stepCount: 4 },
    ],
  },
  {
    key: 'content',
    sections: [{ key: 'contentPages', stepCount: 5 }],
  },
  {
    key: 'system',
    sections: [
      { key: 'settings', stepCount: 4 },
      { key: 'webhooks', stepCount: 5 },
      { key: 'notifications', stepCount: 4 },
      { key: 'eventLogs', stepCount: 3 },
    ],
  },
] as const;

function GuideSection({ sectionKey, stepCount }: { sectionKey: string; stepCount: number }) {
  const t = useTranslations('howto');

  const steps = Array.from({ length: stepCount }, (_, i) =>
    t(`${sectionKey}.step${i + 1}`),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(`${sectionKey}.title`)}</CardTitle>
        <CardDescription>{t(`${sectionKey}.description`)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="list-decimal space-y-2 pl-6">
          {steps.map((step, i) => (
            <li key={i} className="text-sm leading-relaxed">
              {step}
            </li>
          ))}
        </ol>
        <div className="rounded-md bg-muted px-4 py-3">
          <p className="text-sm font-medium">{t('tip')}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(`${sectionKey}.tip`)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function HowtoPage() {
  const t = useTranslations('howto');
  const [activeGroup, setActiveGroup] = useState(GROUPS[0].key);

  const currentGroup = GROUPS.find((g) => g.key === activeGroup) ?? GROUPS[0];
  const defaultTab = currentGroup.sections[0].key;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {GROUPS.map((group) => (
          <button
            key={group.key}
            onClick={() => setActiveGroup(group.key)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              activeGroup === group.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80',
            )}
          >
            {t(`group.${group.key}`)}
          </button>
        ))}
      </div>

      <Tabs key={activeGroup} defaultValue={defaultTab}>
        <TabsList className="flex w-full flex-wrap">
          {currentGroup.sections.map((section) => (
            <TabsTrigger key={section.key} value={section.key}>
              {t(`tab.${section.key}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        {currentGroup.sections.map((section) => (
          <TabsContent key={section.key} value={section.key}>
            <GuideSection sectionKey={section.key} stepCount={section.stepCount} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
