'use client';

import { useState, useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useQuery } from 'urql';
import { RotateCcw } from 'lucide-react';
import { RETURN_REQUESTS_QUERY } from '@/operations/returns';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { CursorPagination } from '@/components/shared/pagination';
import { formatDate } from '@/lib/utils/format-date';

interface ReturnNode {
  id: string;
  status: string;
  reason: string | null;
  createdAt: string;
  order: {
    id: string;
    number: string;
  };
  items: Array<{ id: string }>;
}

function getReturnStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'APPROVED':
    case 'REFUNDED':
      return 'default';
    case 'REJECTED':
      return 'destructive';
    case 'PENDING':
    case 'SHIPPED':
    case 'RECEIVED':
      return 'secondary';
    default:
      return 'outline';
  }
}

const PAGE_SIZE = 10;

export default function ReturnsPage() {
  const locale = useLocale();
  const t = useTranslations('account');
  const [after, setAfter] = useState<string | null>(null);

  const [result] = useQuery({
    query: RETURN_REQUESTS_QUERY,
    variables: { first: PAGE_SIZE, after },
  });

  const edges = result.data?.returnRequests?.edges ?? [];
  const returns: ReturnNode[] = edges.map((e: { node: ReturnNode }) => e.node);
  const pageInfo = result.data?.returnRequests?.pageInfo;

  const handleLoadMore = useCallback(() => {
    if (pageInfo?.endCursor) {
      setAfter(pageInfo.endCursor);
    }
  }, [pageInfo?.endCursor]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('returns')}</h1>
        <Button size="sm" asChild>
          <Link href={`/${locale}/account/orders`}>{t('createReturn')}</Link>
        </Button>
      </div>

      {result.fetching && returns.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : returns.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title={t('noReturns')}
          description="You have no return requests."
          action={{ label: 'View Orders', href: `/${locale}/account/orders` }}
        />
      ) : (
        <div className="space-y-3">
          {returns.map((ret) => (
            <Link key={ret.id} href={`/${locale}/account/returns/${ret.id}`}>
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="space-y-1">
                    <p className="font-medium">Return #{ret.id.slice(0, 8)}</p>
                    <p className="text-sm text-muted-foreground">
                      {t('orderNumber', { number: ret.order.number })} &middot;{' '}
                      {formatDate(ret.createdAt)}
                    </p>
                  </div>
                  <Badge variant={getReturnStatusVariant(ret.status)}>
                    {ret.status.replace(/_/g, ' ')}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          ))}

          <CursorPagination
            hasNextPage={pageInfo?.hasNextPage ?? false}
            isLoading={result.fetching}
            onLoadMore={handleLoadMore}
          />
        </div>
      )}
    </div>
  );
}
