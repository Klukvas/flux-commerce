'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Menu, Heart, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { SearchBar } from './search-bar';
import { useAuth } from '@/lib/auth/use-auth';

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const locale = useLocale();
  const t = useTranslations('nav');
  const { isAuthenticated, customer, logout } = useAuth();

  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-left">
            <Link href={`/${locale}`} onClick={close} className="text-xl font-bold tracking-tight">
              EFlux
            </Link>
          </SheetTitle>
        </SheetHeader>
        <div className="mt-4">
          <SearchBar onSearch={close} />
        </div>
        <nav className="mt-6 flex flex-col gap-1">
          <Link
            href={`/${locale}`}
            onClick={close}
            className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            {t('home')}
          </Link>
          <Link
            href={`/${locale}/catalog`}
            onClick={close}
            className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            {t('catalog')}
          </Link>
          <Link
            href={`/${locale}/collections`}
            onClick={close}
            className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            {t('collections')}
          </Link>

          <Separator className="my-2" />

          <Link
            href={`/${locale}/wishlist`}
            onClick={close}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            <Heart className="h-4 w-4" />
            {t('wishlist')}
          </Link>
          <Link
            href={`/${locale}/compare`}
            onClick={close}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            <ArrowLeftRight className="h-4 w-4" />
            {t('compare')}
          </Link>

          <Separator className="my-2" />

          {isAuthenticated ? (
            <>
              {customer && (
                <div className="px-3 py-2">
                  <p className="text-sm font-medium">
                    {customer.firstName} {customer.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">{customer.email}</p>
                </div>
              )}
              <Link
                href={`/${locale}/account`}
                onClick={close}
                className="rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                {t('account')}
              </Link>
              <Link
                href={`/${locale}/account/orders`}
                onClick={close}
                className="rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                {t('orders')}
              </Link>
              <button
                onClick={() => {
                  close();
                  logout();
                }}
                className="rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
              >
                {t('logout')}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/${locale}/login`}
                onClick={close}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                {t('login')}
              </Link>
              <Link
                href={`/${locale}/register`}
                onClick={close}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                {t('register')}
              </Link>
            </>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
