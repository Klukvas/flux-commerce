'use client';

import { useState, useCallback } from 'react';
import { useMutation } from 'urql';
import { toast } from 'sonner';
import {
  REQUEST_MEDIA_UPLOAD_MUTATION,
  CONFIRM_MEDIA_UPLOAD_MUTATION,
} from '@/operations/products';

interface UploadedMedia {
  id: string;
  url: string;
  altText?: string | null;
  mimeType: string;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function useMediaUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [, requestUpload] = useMutation(REQUEST_MEDIA_UPLOAD_MUTATION);
  const [, confirmUpload] = useMutation(CONFIRM_MEDIA_UPLOAD_MUTATION);

  const upload = useCallback(
    async (
      file: File,
      options: { productId?: string; variantId?: string },
    ): Promise<UploadedMedia | null> => {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        toast.error(`Unsupported file type: ${file.type}`);
        return null;
      }

      // 1. Request presigned URL
      const reqResult = await requestUpload({
        input: {
          fileName: file.name,
          mimeType: file.type,
          productId: options.productId,
          variantId: options.variantId,
        },
      });

      const reqData = reqResult.data?.requestMediaUpload;
      if (reqData?.__typename !== 'RequestMediaUploadSuccess') {
        toast.error(reqData?.message ?? 'Failed to request upload');
        return null;
      }

      // 2. Upload to presigned URL
      try {
        const uploadResponse = await fetch(reqData.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type },
        });

        if (!uploadResponse.ok) {
          toast.error(`Upload failed: ${uploadResponse.status}`);
          return null;
        }
      } catch {
        toast.error('Failed to upload file');
        return null;
      }

      // 3. Confirm upload
      const confirmResult = await confirmUpload({ id: reqData.mediaAsset.id });
      const confirmData = confirmResult.data?.confirmMediaUpload;
      if (confirmData?.__typename !== 'ConfirmMediaUploadSuccess') {
        toast.error('Failed to confirm upload');
        return null;
      }

      return confirmData.mediaAsset;
    },
    [requestUpload, confirmUpload],
  );

  const uploadFiles = useCallback(
    async (
      files: File[],
      options: { productId?: string; variantId?: string },
    ): Promise<UploadedMedia[]> => {
      setIsUploading(true);

      const settled = await Promise.allSettled(files.map((f) => upload(f, options)));

      const results = settled
        .filter((r): r is PromiseFulfilledResult<UploadedMedia | null> => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter((v): v is UploadedMedia => v !== null);

      setIsUploading(false);
      return results;
    },
    [upload],
  );

  return { uploadFiles, isUploading };
}
