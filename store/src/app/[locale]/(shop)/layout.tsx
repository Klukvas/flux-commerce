import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { StorefrontHeader } from '@/components/layout/storefront-header';
import { StorefrontFooter } from '@/components/layout/storefront-footer';
import { CompareBar } from '@/components/shared/compare-bar';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <NuqsAdapter>
      <div className="flex min-h-screen flex-col">
        <StorefrontHeader />
        <main className="flex-1">{children}</main>
        <StorefrontFooter />
        <CompareBar />
      </div>
    </NuqsAdapter>
  );
}
