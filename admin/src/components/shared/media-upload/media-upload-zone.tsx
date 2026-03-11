'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface MediaUploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  maxSize?: number;
  disabled?: boolean;
}

function filterFiles(
  allFiles: File[],
  maxSize: number,
): { valid: File[]; rejected: number } {
  const valid: File[] = [];
  let rejected = 0;

  for (const f of allFiles) {
    if (f.size <= maxSize) {
      valid.push(f);
    } else {
      rejected++;
    }
  }

  return { valid, rejected };
}

export function MediaUploadZone({
  onFilesSelected,
  accept = 'image/jpeg,image/png,image/webp,image/gif',
  maxSize = 10 * 1024 * 1024,
  disabled = false,
}: MediaUploadZoneProps) {
  const t = useTranslations('products');
  const [isDragOver, setIsDragOver] = useState(false);

  const processFiles = useCallback(
    (allFiles: File[]) => {
      const { valid, rejected } = filterFiles(allFiles, maxSize);

      if (rejected > 0) {
        toast.error(`${rejected} file(s) exceeded the size limit and were skipped`);
      }

      if (valid.length > 0) {
        onFilesSelected(valid);
      }
    },
    [maxSize, onFilesSelected],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (disabled) return;
      processFiles(Array.from(e.dataTransfer.files));
    },
    [disabled, processFiles],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      processFiles(Array.from(e.target.files ?? []));
      e.target.value = '';
    },
    [processFiles],
  );

  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors',
        isDragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25',
        disabled && 'cursor-not-allowed opacity-50',
      )}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      <Upload className="mb-2 h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{t('dragAndDrop')}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t('maxFileSize')}</p>
      <p className="text-xs text-muted-foreground">{t('supportedFormats')}</p>
      <input
        type="file"
        className="hidden"
        accept={accept}
        multiple
        onChange={handleChange}
        disabled={disabled}
      />
    </label>
  );
}
