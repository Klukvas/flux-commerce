'use client';

import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  VariantForm,
  type VariantFormValues,
  type WarehouseOption,
} from '@/components/forms/variant-form';
import { MediaUploadZone } from '@/components/shared/media-upload/media-upload-zone';
import { PendingMediaItem } from './pending-media-item';

interface AttributeDefinition {
  id: string;
  name: string;
  slug: string;
  type: string;
  isRequired?: boolean;
  options: Array<{ id: string; value: string; label: string }>;
}

interface CreateVariantDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (values: VariantFormValues) => Promise<void>;
  readonly isLoading: boolean;
  readonly isUploading: boolean;
  readonly attributeDefinitions: AttributeDefinition[];
  readonly warehouses: readonly WarehouseOption[];
  readonly pendingMediaFiles: File[];
  readonly onPendingMediaChange: (files: File[]) => void;
}

export function CreateVariantDialog({
  open,
  onOpenChange,
  onSubmit,
  isLoading,
  isUploading,
  attributeDefinitions,
  warehouses,
  pendingMediaFiles,
  onPendingMediaChange,
}: CreateVariantDialogProps) {
  const t = useTranslations('products');

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        onOpenChange(isOpen);
        if (!isOpen) onPendingMediaChange([]);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('addVariant')}</DialogTitle>
        </DialogHeader>
        {open && (
          <>
            <VariantForm
              onSubmit={onSubmit}
              isLoading={isLoading || isUploading}
              attributeDefinitions={attributeDefinitions}
              warehouses={warehouses}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium">{t('media')}</p>
              <MediaUploadZone
                onFilesSelected={(files) => onPendingMediaChange([...pendingMediaFiles, ...files])}
                disabled={isUploading}
              />
              {pendingMediaFiles.length > 0 && (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {pendingMediaFiles.map((file, i) => (
                    <PendingMediaItem
                      key={`${file.name}-${file.size}-${i}`}
                      file={file}
                      isPrimary={i === 0}
                      onSetPrimary={() => {
                        const next = [...pendingMediaFiles];
                        const [item] = next.splice(i, 1);
                        onPendingMediaChange([item, ...next]);
                      }}
                      onDelete={() =>
                        onPendingMediaChange(pendingMediaFiles.filter((_, idx) => idx !== i))
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
