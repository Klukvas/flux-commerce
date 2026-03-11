'use client';

import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import {
  LayoutDashboard,
  ShoppingBag,
  RotateCcw,
  MapPin,
  Settings,
  Menu,
} from 'lucide-react';
import { ProtectedRoute } from '@/lib/auth/protected-route';
import { StorefrontHeader } from '@/components/layout/storefront-header';
import { StorefrontFooter } from '@/components/layout/storefront-footer';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ElementType;
}

function AccountSidebar() {
  const locale = useLocale();
  const pathname = usePathname();
  const tAccount = useTranslations('account');
  const tNav = useTranslations('nav');
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = [
    { href: `/${locale}/account`, labelKey: 'dashboard', icon: LayoutDashboard },
    { href: `/${locale}/account/orders`, labelKey: 'orders', icon: ShoppingBag },
    { href: `/${locale}/account/returns`, labelKey: 'returns', icon: RotateCcw },
    { href: `/${locale}/account/addresses`, labelKey: 'addresses', icon: MapPin },
    { href: `/${locale}/account/settings`, labelKey: 'settings', icon: Settings },
  ];

  const navLabels: Record<string, string> = {
    dashboard: tAccount('dashboard'),
    orders: tNav('orders'),
    returns: tNav('returns'),
    addresses: tNav('addresses'),
    settings: tNav('settings'),
  };

  function isActive(href: string) {
    if (href === `/${locale}/account`) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  }

  const currentLabel = navItems.find((item) => isActive(item.href))?.labelKey ?? 'dashboard';

  return (
    <>
      {/* Mobile dropdown */}
      <div className="lg:hidden">
        <Button
          variant="outline"
          className="mb-4 w-full justify-between"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          <span className="flex items-center gap-2">
            <Menu className="h-4 w-4" />
            {navLabels[currentLabel]}
          </span>
        </Button>
        {mobileOpen && (
          <nav className="mb-4 space-y-1 rounded-md border bg-card p-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive(item.href)
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {navLabels[item.labelKey]}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <h2 className="mb-4 text-lg font-semibold">{tAccount('title')}</h2>
        <Separator className="mb-4" />
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive(item.href)
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                {navLabels[item.labelKey]}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <NuqsAdapter>
        <div className="flex min-h-screen flex-col">
          <StorefrontHeader />
          <main className="mx-auto flex w-full max-w-7xl flex-1 gap-8 px-4 py-8 sm:px-6 lg:px-8">
            <AccountSidebar />
            <div className="min-w-0 flex-1">{children}</div>
          </main>
          <StorefrontFooter />
        </div>
      </NuqsAdapter>
    </ProtectedRoute>
  );
}
