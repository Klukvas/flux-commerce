'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Fragment } from 'react';

const segmentKeys: Record<string, string> = {
  dashboard: 'nav.dashboard',
  products: 'nav.products',
  categories: 'nav.categories',
  collections: 'nav.collections',
  attributes: 'nav.attributes',
  orders: 'nav.orders',
  payments: 'nav.payments',
  inventory: 'nav.stockOverview',
  warehouses: 'nav.warehouses',
  pricing: 'nav.pricing',
  currencies: 'nav.currencies',
  'price-lists': 'nav.priceLists',
  discounts: 'nav.discounts',
  coupons: 'nav.coupons',
  tax: 'nav.tax',
  shipping: 'nav.shipping',
  content: 'nav.content',
  pages: 'nav.pages',
  settings: 'nav.settings',
  webhooks: 'nav.webhooks',
  notifications: 'nav.notifications',
  'event-logs': 'nav.eventLogs',
  howto: 'nav.howto',
  new: 'common.create',
};

export function Breadcrumbs() {
  const pathname = usePathname();
  const t = useTranslations();

  const segments = pathname.split('/').filter(Boolean);
  // Remove locale
  const pathSegments = segments.slice(1);

  if (pathSegments.length === 0) return null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {pathSegments.map((segment, index) => {
          const isLast = index === pathSegments.length - 1;
          const href = `/${segments[0]}/${pathSegments.slice(0, index + 1).join('/')}`;
          const key = segmentKeys[segment];
          const label = key ? t(key) : segment;

          return (
            <Fragment key={segment + index}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={href}>{label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
