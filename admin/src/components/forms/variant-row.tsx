'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ChevronRight, ChevronDown, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  VariantForm,
  type VariantFormValues,
  type WarehouseOption,
} from '@/components/forms/variant-form';
import { INVENTORY_ITEM_QUERY } from '@/operations/inventory';
import { MediaUploadZone } from '@/components/shared/media-upload/media-upload-zone';
import { MediaGallery } from '@/components/shared/media-upload/media-gallery';
import { useMediaUpload } from '@/lib/hooks/use-media-upload';
import {
  DELETE_MEDIA_MUTATION,
  REORDER_MEDIA_MUTATION,
  UPDATE_MEDIA_MUTATION,
} from '@/operations/products';
import { resolveMediaUrl } from '@/lib/utils/storage';

interface MediaItem {
  id: string;
  url: string;
  altText?: string | null;
  mimeType?: string;
}

interface VariantPrice {
  id: string;
  amount: number;
  currencyCode: string;
}

interface AttributeValue {
  id: string;
  attributeDefinitionId: string;
  value: unknown;
}

interface AttributeDefinition {
  id: string;
  name: string;
  slug: string;
  type: string;
  isRequired?: boolean;
  options: Array<{ id: string; value: string; label: string }>;
}

export interface VariantListItem {
  id: string;
  sku: string;
  name?: string;
  prices?: VariantPrice[];
  attributeValues?: AttributeValue[];
  media?: MediaItem[];
}

interface VariantRowProps {
  variant: VariantListItem;
  attributeDefinitions: AttributeDefinition[];
  warehouses?: readonly WarehouseOption[];
  expanded: boolean;
  onToggle: () => void;
  onUpdate: (values: VariantFormValues) => Promise<void>;
  onDelete: () => void;
  onMediaChange: () => void;
  isUpdating: boolean;
}

function formatPrice(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
  }).format(amount / 100);
}

function buildDefaultValues(
  variant: VariantListItem,
  attributeDefinitions: AttributeDefinition[],
): VariantFormValues {
  return {
    name: variant.name ?? '',
    sku: variant.sku,
    attributes: attributeDefinitions.map((def) => {
      const existing = variant.attributeValues?.find((av) => av.attributeDefinitionId === def.id);
      return { definitionId: def.id, value: existing ? String(existing.value) : '' };
    }),
    prices: variant.prices?.map((p) => ({
      currencyCode: p.currencyCode,
      amount: (p.amount / 100).toFixed(2),
    })) ?? [{ currencyCode: 'USD', amount: '' }],
  };
}

const MAX_THUMBNAILS = 4;

export function VariantRow({
  variant,
  attributeDefinitions,
  warehouses = [],
  expanded,
  onToggle,
  onUpdate,
  onDelete,
  onMediaChange,
  isUpdating,
}: VariantRowProps) {
  const t = useTranslations('products');
  const tInventory = useTranslations('inventory');
  const { uploadFiles, isUploading } = useMediaUpload();

  const [{ data: inventoryData }] = useQuery({
    query: INVENTORY_ITEM_QUERY,
    variables: { variantId: variant.id },
    pause: !expanded,
  });
  const [, executeDeleteMedia] = useMutation(DELETE_MEDIA_MUTATION);
  const [, executeReorderMedia] = useMutation(REORDER_MEDIA_MUTATION);
  const [, executeUpdateMedia] = useMutation(UPDATE_MEDIA_MUTATION);
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);

  const mediaItems = variant.media ?? [];
  const thumbnails = mediaItems.slice(0, MAX_THUMBNAILS);
  const extraCount = mediaItems.length - MAX_THUMBNAILS;

  async function handleUpload(files: File[]) {
    await uploadFiles(files, { variantId: variant.id });
    onMediaChange();
  }

  async function handleDeleteMedia(mediaId: string) {
    setDeletingMediaId(mediaId);
    const result = await executeDeleteMedia({ id: mediaId });
    const payload = result.data?.deleteMedia;
    if (payload?.__typename === 'DeleteMediaSuccess') {
      onMediaChange();
    } else {
      toast.error(payload?.message ?? 'Failed to delete media');
    }
    setDeletingMediaId(null);
  }

  async function handleUpdateAltText(mediaId: string, altText: string) {
    const result = await executeUpdateMedia({ id: mediaId, altText });
    const payload = result.data?.updateMediaAsset;
    if (payload?.__typename === 'UpdateMediaSuccess') {
      onMediaChange();
    } else {
      toast.error(payload?.message ?? 'Failed to update alt text');
    }
  }

  async function handleSetPrimary(mediaId: string) {
    const currentIds = mediaItems.map((m) => m.id);
    // Move the selected image to position 0, keep the rest in order
    const reordered = [mediaId, ...currentIds.filter((id) => id !== mediaId)];

    const result = await executeReorderMedia({
      ids: reordered,
      variantId: variant.id,
    });

    if (!result.error && result.data?.reorderMedia) {
      onMediaChange();
    } else {
      toast.error(result.error?.message ?? 'Failed to set primary image');
    }
  }

  return (
    <div className="rounded-lg border">
      {/* Collapsed header */}
      <button
        type="button"
        className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/50 transition-colors"
        onClick={onToggle}
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}

        {/* Thumbnails */}
        {thumbnails.length > 0 && (
          <div className="flex items-center gap-1 shrink-0">
            {thumbnails.map((m) => (
              <div
                key={m.id}
                className="relative h-10 w-10 overflow-hidden rounded border bg-muted"
              >
                <Image
                  src={resolveMediaUrl(m.url)}
                  alt={m.altText ?? ''}
                  fill
                  className="object-cover"
                  sizes="40px"
                />
              </div>
            ))}
            {extraCount > 0 && (
              <div className="flex h-10 w-10 items-center justify-center rounded border bg-muted text-xs text-muted-foreground">
                +{extraCount}
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{variant.name ?? variant.sku}</p>
          <p className="text-sm text-muted-foreground">SKU: {variant.sku}</p>
          {(variant.attributeValues?.length ?? 0) > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {variant.attributeValues?.map((av) => (
                <Badge key={av.id} variant="outline" className="text-xs">
                  {String(av.value)}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            {variant.prices?.map((p) => (
              <p key={p.id} className="text-sm">
                {formatPrice(p.amount, p.currencyCode)}
              </p>
            ))}
          </div>
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t px-4 py-4 space-y-6">
          <VariantForm
            variantId={variant.id}
            defaultValues={buildDefaultValues(variant, attributeDefinitions)}
            onSubmit={onUpdate}
            isLoading={isUpdating}
            attributeDefinitions={attributeDefinitions}
          />

          {warehouses.length > 0 && (
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">{tInventory('title')}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {warehouses.map((w) => {
                  const stockLevel = inventoryData?.inventoryItem?.stockLevels?.find(
                    (sl: { warehouseId: string }) => sl.warehouseId === w.id,
                  );
                  return (
                    <div key={w.id} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        {w.name} ({w.code})
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={stockLevel?.onHand ?? 0}
                          disabled
                          className="bg-muted h-8"
                        />
                        {(stockLevel?.reserved ?? 0) > 0 && (
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {tInventory('reserved')}: {stockLevel.reserved}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h4 className="text-sm font-medium">{t('media')}</h4>
            <MediaUploadZone onFilesSelected={handleUpload} disabled={isUploading} />
            <MediaGallery
              items={mediaItems}
              onDelete={handleDeleteMedia}
              onSetPrimary={handleSetPrimary}
              onUpdateAltText={handleUpdateAltText}
              isDeleting={deletingMediaId}
            />
          </div>

          <div className="flex justify-end">
            <Button variant="destructive" size="sm" onClick={onDelete}>
              <Trash2 className="mr-1 h-4 w-4" />
              {t('deleteVariant')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
