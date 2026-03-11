'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('common');

  useEffect(() => {
    console.error('[DashboardError]', error);
  }, [error]);

  return (
    <div className="flex h-[450px] flex-col items-center justify-center gap-4">
      <AlertCircle className="h-12 w-12 text-destructive" />
      <h2 className="text-xl font-semibold">{t('unexpectedError')}</h2>
      <p className="text-sm text-muted-foreground">{t('unexpectedErrorDescription')}</p>
      {error.digest && <p className="text-xs text-muted-foreground">ID: {error.digest}</p>}
      <Button variant="outline" onClick={reset}>
        {t('tryAgain')}
      </Button>
    </div>
  );
}
