'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Heart, ArrowLeftRight, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { MoneyDisplay } from '@/components/shared/money-display';
import { useWishlist } from '@/lib/wishlist/use-wishlist';
import { useCompare } from '@/lib/compare/use-compare';
import { cn } from '@/lib/utils';
import { resolveMediaUrl } from '@/lib/utils/storage';
import type { CatalogVariant } from '@/lib/types/catalog-variant';

interface ProductCardProps {
  variant: CatalogVariant;
  onQuickView?: (productSlug: string, sku: string) => void;
}

export function ProductCard({ variant, onQuickView }: ProductCardProps) {
  const locale = useLocale();
  const t = useTranslations('product');
  const { toggle: toggleWishlist, has: hasInWishlist } = useWishlist();
  const { toggle: toggleCompare, has: hasInCompare } = useCompare();

  // Variant image with fallback to product image
  const variantImage = [...variant.media].sort((a, b) => a.position - b.position)[0];
  const productImage = variant.product?.media
    ? [...variant.product.media].sort((a, b) => a.position - b.position)[0]
    : undefined;
  const image = variantImage ?? productImage;
  const imageUrl = image ? resolveMediaUrl(image.url) : '/placeholder.svg';
  const altText = image?.altText ?? variant.name ?? variant.product?.name ?? '';

  const displayName = variant.name || variant.product?.name || '';
  const price = variant.prices[0];
  const category = variant.product?.categories?.[0];
  const productId = variant.product?.id ?? variant.id;

  const isInWishlist = hasInWishlist(productId);
  const isInCompare = hasInCompare(productId);

  const href = variant.product?.slug
    ? `/${locale}/products/${variant.product.slug}?sku=${variant.sku}`
    : '#';

  return (
    <motion.div className="group relative" whileHover={{ y: -4 }} transition={{ duration: 0.2 }}>
      <Link href={href} className="block">
        <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
          <Image
            src={imageUrl}
            alt={altText}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {/* Hover overlay actions */}
          <div className="absolute inset-0 flex items-end justify-center bg-black/0 p-4 opacity-0 transition-all duration-300 group-hover:bg-black/10 group-hover:opacity-100">
            {onQuickView && variant.product?.slug && (
              <Button
                size="sm"
                variant="secondary"
                className="translate-y-2 transition-transform group-hover:translate-y-0"
                onClick={(e) => {
                  e.preventDefault();
                  onQuickView(variant.product!.slug, variant.sku);
                }}
              >
                <Eye className="mr-1 h-4 w-4" />
                {t('quickView')}
              </Button>
            )}
          </div>

          {/* Top-right action buttons */}
          <div className="absolute right-2 top-2 flex flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              onClick={(e) => {
                e.preventDefault();
                toggleWishlist(productId);
              }}
              className={cn(
                'rounded-full bg-white/90 p-2 shadow-sm backdrop-blur-sm transition-colors hover:bg-white',
                isInWishlist && 'text-red-500',
              )}
              aria-label={isInWishlist ? t('removeFromWishlist') : t('addToWishlist')}
            >
              <Heart className={cn('h-4 w-4', isInWishlist && 'fill-current')} />
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                toggleCompare(productId);
              }}
              className={cn(
                'rounded-full bg-white/90 p-2 shadow-sm backdrop-blur-sm transition-colors hover:bg-white',
                isInCompare && 'text-primary',
              )}
              aria-label={isInCompare ? t('removeFromCompare') : t('addToCompare')}
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3">
          {category && <p className="text-xs text-muted-foreground">{category.name}</p>}
          <h3 className="mt-0.5 text-sm font-medium leading-tight">{displayName}</h3>
          {price && (
            <div className="mt-1">
              <MoneyDisplay
                amount={price.amount}
                currency={price.currencyCode}
                compareAt={price.compareAtAmount}
              />
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
