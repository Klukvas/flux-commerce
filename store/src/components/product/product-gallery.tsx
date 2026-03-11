'use client';

import { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { resolveMediaUrl } from '@/lib/utils/storage';

interface MediaItem {
  id: string;
  url: string;
  altText: string | null;
  position: number;
}

interface ProductGalleryProps {
  media: MediaItem[];
}

export function ProductGallery({ media }: ProductGalleryProps) {
  const sorted = [...media].sort((a, b) => a.position - b.position);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const current = sorted[selectedIndex];

  if (sorted.length === 0) {
    return (
      <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
        <Image
          src="/placeholder.svg"
          alt="No image available"
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
      </div>
    );
  }

  const imageUrl = resolveMediaUrl(current.url);
  const altText = current.altText ?? 'Product image';

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Main image */}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="relative aspect-square w-full cursor-zoom-in overflow-hidden rounded-lg bg-muted"
          aria-label="Open fullsize image"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0"
            >
              <Image
                src={imageUrl}
                alt={altText}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
            </motion.div>
          </AnimatePresence>
        </button>

        {/* Thumbnail strip */}
        {sorted.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sorted.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedIndex(index)}
                className={cn(
                  'relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md border-2 transition-colors',
                  index === selectedIndex
                    ? 'border-primary'
                    : 'border-transparent hover:border-muted-foreground/40',
                )}
                aria-label={`View image ${index + 1}`}
              >
                <Image
                  src={resolveMediaUrl(item.url)}
                  alt={item.altText ?? `Product thumbnail ${index + 1}`}
                  fill
                  className="object-cover"
                  sizes="64px"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-4xl p-2 sm:p-4">
          <DialogTitle className="sr-only">Product image</DialogTitle>
          <div className="relative aspect-square w-full overflow-hidden rounded-md bg-muted">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0"
              >
                <Image
                  src={imageUrl}
                  alt={altText}
                  fill
                  className="object-contain"
                  sizes="(max-width: 768px) 100vw, 80vw"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Lightbox thumbnails */}
          {sorted.length > 1 && (
            <div className="flex justify-center gap-2 pt-2">
              {sorted.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className={cn(
                    'relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md border-2 transition-colors',
                    index === selectedIndex
                      ? 'border-primary'
                      : 'border-transparent hover:border-muted-foreground/40',
                  )}
                  aria-label={`View image ${index + 1}`}
                >
                  <Image
                    src={resolveMediaUrl(item.url)}
                    alt={item.altText ?? `Thumbnail ${index + 1}`}
                    fill
                    className="object-cover"
                    sizes="56px"
                  />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
