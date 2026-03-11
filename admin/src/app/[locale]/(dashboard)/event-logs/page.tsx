'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery } from 'urql';
import { useTranslations } from 'next-intl';
import { ScrollText } from 'lucide-react';
import { EVENT_LOGS_QUERY } from '@/operations/event-logs';
import { formatDateTime } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

interface EventLog {
  readonly id: string;
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly actorType: string | null;
  readonly actorId: string | null;
  readonly payload: unknown;
  readonly createdAt: string;
}

interface EventLogEdge {
  readonly node: EventLog;
  readonly cursor: string;
}

interface CursorPageInfo {
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

export default function EventLogsPage() {
  const t = useTranslations('eventLogsPage');

  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [aggregateTypeFilter, setAggregateTypeFilter] = useState('');
  const [afterCursor, setAfterCursor] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<EventLog | null>(null);

  const variables = useMemo(
    () => ({
      input: {
        first: 20,
        after: afterCursor,
        eventType: eventTypeFilter || undefined,
        aggregateType: aggregateTypeFilter || undefined,
      },
    }),
    [afterCursor, eventTypeFilter, aggregateTypeFilter],
  );

  const [{ data, fetching }] = useQuery({
    query: EVENT_LOGS_QUERY,
    variables,
  });

  const edges: ReadonlyArray<EventLogEdge> = useMemo(
    () => data?.eventLogs?.edges ?? [],
    [data],
  );

  const logs: ReadonlyArray<EventLog> = useMemo(
    () => edges.map((edge) => edge.node),
    [edges],
  );

  const pageInfo: CursorPageInfo | undefined = data?.eventLogs?.pageInfo;
  const totalCount: number = data?.eventLogs?.totalCount ?? 0;

  const handleEventTypeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setEventTypeFilter(e.target.value);
      setAfterCursor(null);
    },
    [],
  );

  const handleAggregateTypeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setAggregateTypeFilter(e.target.value);
      setAfterCursor(null);
    },
    [],
  );

  const handleLoadMore = useCallback(() => {
    if (pageInfo?.endCursor) {
      setAfterCursor(pageInfo.endCursor);
    }
  }, [pageInfo]);

  const handleDialogOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setSelectedLog(null);
    }
  }, []);

  const handleRowClick = useCallback((log: EventLog) => {
    setSelectedLog(log);
  }, []);

  if (fetching && !afterCursor) return <LoadingSkeleton />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        {totalCount > 0 && (
          <span className="text-sm text-muted-foreground">
            {totalCount} {t('totalEvents')}
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <Input
          placeholder={t('filterByEventType')}
          value={eventTypeFilter}
          onChange={handleEventTypeChange}
          className="h-8 w-[200px]"
        />
        <Input
          placeholder={t('filterByAggregateType')}
          value={aggregateTypeFilter}
          onChange={handleAggregateTypeChange}
          className="h-8 w-[200px]"
        />
      </div>

      {logs.length === 0 && !afterCursor ? (
        <EmptyState
          icon={ScrollText}
          title={t('noLogs')}
          description={t('noLogsDescription')}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{t('eventLog')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left font-medium">
                        {t('eventType')}
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        {t('aggregateType')}
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        {t('aggregateId')}
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        {t('actorType')}
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        {t('actorId')}
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        {t('createdAt')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleRowClick(log)}
                      >
                        <td className="px-4 py-2">
                          <Badge variant="default">{log.eventType}</Badge>
                        </td>
                        <td className="px-4 py-2">
                          <Badge variant="outline">{log.aggregateType}</Badge>
                        </td>
                        <td className="px-4 py-2">
                          <span className="font-mono text-xs truncate max-w-[120px] inline-block">
                            {log.aggregateId}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {log.actorType ?? '-'}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {log.actorId ?? '-'}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground text-xs">
                          {formatDateTime(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {pageInfo?.hasNextPage && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={fetching}
              >
                {t('loadMore')}
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={!!selectedLog} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('eventDetails')}</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">{t('eventType')}: </span>
                  <Badge variant="default">{selectedLog.eventType}</Badge>
                </div>
                <div>
                  <span className="font-medium">{t('aggregateType')}: </span>
                  <Badge variant="outline">{selectedLog.aggregateType}</Badge>
                </div>
                <div>
                  <span className="font-medium">{t('aggregateId')}: </span>
                  <span className="font-mono text-xs">
                    {selectedLog.aggregateId}
                  </span>
                </div>
                <div>
                  <span className="font-medium">{t('createdAt')}: </span>
                  {formatDateTime(selectedLog.createdAt)}
                </div>
                {selectedLog.actorType && (
                  <div>
                    <span className="font-medium">{t('actorType')}: </span>
                    {selectedLog.actorType}
                  </div>
                )}
                {selectedLog.actorId && (
                  <div>
                    <span className="font-medium">{t('actorId')}: </span>
                    {selectedLog.actorId}
                  </div>
                )}
              </div>

              <div>
                <span className="text-sm font-medium">{t('payload')}</span>
                <pre className="whitespace-pre-wrap break-all text-xs mt-1 rounded-md bg-muted p-3">
                  {JSON.stringify(selectedLog.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
