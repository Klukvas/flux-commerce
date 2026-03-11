'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Separator } from '@/components/ui/separator';

export function StorefrontFooter() {
  const locale = useLocale();
  const t = useTranslations('footer');
  const tNav = useTranslations('nav');

  const year = new Date().getFullYear();

  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link href={`/${locale}`} className="text-xl font-bold tracking-tight">
              EFlux
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">
              Premium products curated for the modern lifestyle.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h3 className="text-sm font-semibold">{tNav('catalog')}</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link
                  href={`/${locale}/catalog`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {tNav('catalog')}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/collections`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {tNav('collections')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Account */}
          <div>
            <h3 className="text-sm font-semibold">{tNav('account')}</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link
                  href={`/${locale}/account/orders`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {tNav('orders')}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/account/addresses`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {tNav('addresses')}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/wishlist`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {tNav('wishlist')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Info */}
          <div>
            <h3 className="text-sm font-semibold">Info</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link
                  href={`/${locale}/pages/about`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {t('about')}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/pages/terms`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {t('terms')}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/pages/privacy`}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {t('privacy')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <p className="text-center text-xs text-muted-foreground">
          {t('copyright', { year })}
        </p>
      </div>
    </footer>
  );
}
