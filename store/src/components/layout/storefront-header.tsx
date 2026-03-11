'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Heart, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MegaMenu } from './mega-menu';
import { SearchBar } from './search-bar';
import { CartIcon } from './cart-icon';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { UserNav } from './user-nav';
import { LocaleSwitcher } from './locale-switcher';
import { ThemeToggle } from './theme-toggle';
import { MobileNav } from './mobile-nav';
import { cn } from '@/lib/utils';

export function StorefrontHeader() {
  const locale = useLocale();
  const t = useTranslations('nav');
  const [cartOpen, setCartOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 0);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-50 w-full border-b transition-all duration-200',
          scrolled
            ? 'bg-background/80 backdrop-blur-lg'
            : 'bg-background',
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          {/* Mobile nav trigger */}
          <MobileNav />

          {/* Logo */}
          <Link
            href={`/${locale}`}
            className="text-xl font-bold tracking-tight"
          >
            EFlux
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-6 lg:flex">
            <Link
              href={`/${locale}/catalog`}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('catalog')}
            </Link>
            <MegaMenu />
            <Link
              href={`/${locale}/collections`}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('collections')}
            </Link>
          </nav>

          {/* Search (desktop) */}
          <div className="ml-auto hidden w-full max-w-xs lg:block">
            <SearchBar />
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1">
            <div className="hidden sm:flex sm:items-center sm:gap-1">
              <Button variant="ghost" size="icon" asChild>
                <Link href={`/${locale}/wishlist`} aria-label={t('wishlist')}>
                  <Heart className="h-5 w-5" />
                </Link>
              </Button>
              <Button variant="ghost" size="icon" asChild>
                <Link href={`/${locale}/compare`} aria-label={t('compare')}>
                  <ArrowLeftRight className="h-5 w-5" />
                </Link>
              </Button>
            </div>
            <CartIcon onClick={() => setCartOpen(true)} />
            <UserNav />
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />
    </>
  );
}
