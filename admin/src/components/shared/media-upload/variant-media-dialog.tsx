'use client';

import { useState } from 'react';
import { useMutation } from 'urql';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MediaUploadZone } from './media-upload-zone';
import { MediaGallery } from './media-gallery';
import { useMediaUpload } from '@/lib/hooks/use-media-upload';
import { DELETE_MEDIA_MUTATION } from '@/operations/products';

interface MediaItem {
  id: string;
  url: string;
  altText?: string | null;
  mimeType?: string;
}

interface VariantMediaDialogProps {
  variantId: string;
  variantName: string;
  media: MediaItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMediaChange: () => void;
}

export function VariantMediaDialog({
  variantId,
  variantName,
  media,
  open,
  onOpenChange,
  onMediaChange,
}: VariantMediaDialogProps) {
  const t = useTranslations('products');
  const { uploadFiles, isUploading } = useMediaUpload();
  const [, executeDeleteMedia] = useMutation(DELETE_MEDIA_MUTATION);
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);

  async function handleUpload(files: File[]) {
    await uploadFiles(files, { variantId });
    onMediaChange();
  }

  async function handleDelete(mediaId: string) {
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t('variantMedia')} — {variantName}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <MediaUploadZone onFilesSelected={handleUpload} disabled={isUploading} />
          <MediaGallery
            items={media}
            onDelete={handleDelete}
            isDeleting={deletingMediaId}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
