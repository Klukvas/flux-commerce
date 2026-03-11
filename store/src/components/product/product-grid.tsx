'use client';

import { ProductCard } from './product-card';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

interface ProductGridProps {
  variants: CatalogVariant[];
  onQuickView?: (productSlug: string, sku: string) => void;
}

export function ProductGrid({ variants, onQuickView }: ProductGridProps) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
      {variants.map((variant) => (
        <ProductCard key={variant.id} variant={variant} onQuickView={onQuickView} />
      ))}
    </div>
  );
}
