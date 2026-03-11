'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface Readiness {
  readonly hasVariant: boolean;
  readonly hasPrice: boolean;
  readonly hasMedia: boolean;
}

interface ProductHeaderProps {
  readonly name: string;
  readonly status: string;
  readonly readiness: Readiness;
  readonly publishing: boolean;
  readonly archiving: boolean;
  readonly onPublish: () => void;
  readonly onArchive: () => void;
}

export function ProductHeader({
  name,
  status,
  readiness,
  publishing,
  archiving,
  onPublish,
  onArchive,
}: ProductHeaderProps) {
  const t = useTranslations('products');

  const canPublish = readiness.hasVariant && readiness.hasPrice && readiness.hasMedia;

  const missingItems: string[] = [];
  if (!readiness.hasVariant) missingItems.push(t('checklistVariant'));
  if (!readiness.hasPrice) missingItems.push(t('checklistPrice'));
  if (!readiness.hasMedia) missingItems.push(t('checklistMedia'));

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">{name}</h1>
        <StatusBadge status={status} />
      </div>
      <div className="flex items-center gap-2">
        {status === 'DRAFT' && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={canPublish ? undefined : 0}>
                  <Button onClick={onPublish} disabled={publishing || !canPublish}>
                    {t('publish')}
                  </Button>
                </span>
              </TooltipTrigger>
              {!canPublish && (
                <TooltipContent>
                  <p>{t('publishBlockedTooltip')}</p>
                  <ul className="mt-1 list-disc pl-4 text-xs">
                    {missingItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        )}
        {status === 'ACTIVE' && (
          <Button variant="outline" onClick={onArchive} disabled={archiving}>
            {t('archive')}
          </Button>
        )}
      </div>
    </div>
  );
}
