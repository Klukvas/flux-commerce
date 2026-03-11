'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQuery } from 'urql';
import { useTranslations } from 'next-intl';
import { Bell } from 'lucide-react';
import {
  NOTIFICATION_MESSAGES_QUERY,
  NOTIFICATION_TEMPLATES_QUERY,
} from '@/operations/notifications';
import { formatDateTime } from '@/lib/utils/format-date';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

type MessageChannel = 'EMAIL' | 'SMS' | 'PUSH';
type MessageStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'BOUNCED';

const MESSAGE_CHANNELS: ReadonlyArray<MessageChannel> = ['EMAIL', 'SMS', 'PUSH'];
const MESSAGE_STATUSES: ReadonlyArray<MessageStatus> = [
  'PENDING',
  'SENT',
  'DELIVERED',
  'FAILED',
  'BOUNCED',
];

interface NotificationLog {
  readonly id: string;
  readonly event: string;
  readonly errorMessage: string | null;
  readonly createdAt: string;
}

interface NotificationMessage {
  readonly id: string;
  readonly templateId: string | null;
  readonly channel: string;
  readonly recipient: string;
  readonly subject: string | null;
  readonly body: string;
  readonly status: string;
  readonly context: unknown;
  readonly sentAt: string | null;
  readonly createdAt: string;
  readonly logs: ReadonlyArray<NotificationLog>;
}

interface NotificationTemplate {
  readonly id: string;
  readonly slug: string;
  readonly channel: string;
  readonly subjectTemplate: string | null;
  readonly bodyTemplate: string;
  readonly locale: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

function MessagesTab() {
  const t = useTranslations('notificationsPage');

  const [channelFilter, setChannelFilter] = useState<MessageChannel | null>(null);
  const [statusFilter, setStatusFilter] = useState<MessageStatus | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<string | null>(null);

  const variables = useMemo(
    () => ({
      first: 50,
      channel: channelFilter,
      status: statusFilter,
    }),
    [channelFilter, statusFilter],
  );

  const [{ data, fetching }] = useQuery({
    query: NOTIFICATION_MESSAGES_QUERY,
    variables,
  });

  const messages: ReadonlyArray<NotificationMessage> = useMemo(
    () => data?.notificationMessages ?? [],
    [data],
  );

  const selectedMessageData = useMemo(
    () => messages.find((m) => m.id === selectedMessage) ?? null,
    [messages, selectedMessage],
  );

  const handleChannelChange = useCallback((value: string) => {
    setChannelFilter(value === 'ALL' ? null : (value as MessageChannel));
  }, []);

  const handleStatusChange = useCallback((value: string) => {
    setStatusFilter(value === 'ALL' ? null : (value as MessageStatus));
  }, []);

  const handleDialogOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setSelectedMessage(null);
    }
  }, []);

  if (fetching) return <LoadingSkeleton />;

  return (
    <>
      <div className="flex items-center gap-4 mb-4">
        <Select value={channelFilter ?? 'ALL'} onValueChange={handleChannelChange}>
          <SelectTrigger className="h-8 w-[150px]">
            <SelectValue placeholder={t('channel')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t('allChannels')}</SelectItem>
            {MESSAGE_CHANNELS.map((ch) => (
              <SelectItem key={ch} value={ch}>
                {ch}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter ?? 'ALL'} onValueChange={handleStatusChange}>
          <SelectTrigger className="h-8 w-[150px]">
            <SelectValue placeholder={t('status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t('allStatuses')}</SelectItem>
            {MESSAGE_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {messages.length === 0 ? (
        <EmptyState icon={Bell} title={t('noMessages')} description={t('noMessagesDescription')} />
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <Card
              key={msg.id}
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setSelectedMessage(msg.id)}
            >
              <CardContent className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Badge variant="secondary">{msg.channel}</Badge>
                  <span className="truncate text-sm font-medium">{msg.recipient}</span>
                  {msg.subject && (
                    <span className="truncate text-sm text-muted-foreground">{msg.subject}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge status={msg.status} />
                  <span className="text-xs text-muted-foreground">
                    {msg.sentAt ? formatDateTime(msg.sentAt) : '-'}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selectedMessage} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('messageDetails')}</DialogTitle>
          </DialogHeader>
          {selectedMessageData && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">{t('channel')}: </span>
                  <Badge variant="secondary">{selectedMessageData.channel}</Badge>
                </div>
                <div>
                  <span className="font-medium">{t('status')}: </span>
                  <StatusBadge status={selectedMessageData.status} />
                </div>
                <div>
                  <span className="font-medium">{t('recipient')}: </span>
                  {selectedMessageData.recipient}
                </div>
                <div>
                  <span className="font-medium">{t('sentAt')}: </span>
                  {selectedMessageData.sentAt ? formatDateTime(selectedMessageData.sentAt) : '-'}
                </div>
                {selectedMessageData.subject && (
                  <div className="col-span-2">
                    <span className="font-medium">{t('subject')}: </span>
                    {selectedMessageData.subject}
                  </div>
                )}
              </div>

              <div>
                <span className="text-sm font-medium">{t('body')}</span>
                <pre className="whitespace-pre-wrap break-all text-xs mt-1 rounded-md bg-muted p-3">
                  {selectedMessageData.body}
                </pre>
              </div>

              <div>
                <span className="text-sm font-medium">{t('context')}</span>
                <pre className="whitespace-pre-wrap break-all text-xs mt-1 rounded-md bg-muted p-3">
                  {JSON.stringify(selectedMessageData.context, null, 2)}
                </pre>
              </div>

              {selectedMessageData.logs.length > 0 && (
                <div>
                  <span className="text-sm font-medium">{t('logs')}</span>
                  <div className="mt-2 space-y-2 border-l-2 border-muted pl-4">
                    {selectedMessageData.logs.map((log) => (
                      <div key={log.id} className="text-sm">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{log.event}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        {log.errorMessage && (
                          <p className="mt-1 text-xs text-destructive">{log.errorMessage}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TemplatesTab() {
  const t = useTranslations('notificationsPage');
  const tCommon = useTranslations('common');

  const [{ data, fetching }] = useQuery({
    query: NOTIFICATION_TEMPLATES_QUERY,
  });

  const templates: ReadonlyArray<NotificationTemplate> = useMemo(
    () => data?.notificationTemplates ?? [],
    [data],
  );

  if (fetching) return <LoadingSkeleton variant="card" />;

  if (templates.length === 0) {
    return (
      <EmptyState icon={Bell} title={t('noTemplates')} description={t('noTemplatesDescription')} />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {templates.map((tpl) => (
        <Card key={tpl.id}>
          <CardHeader>
            <CardTitle className="text-sm font-medium">{tpl.slug}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{tpl.channel}</Badge>
              <Badge variant="outline">{tpl.locale}</Badge>
              <Badge variant={tpl.isActive ? 'default' : 'destructive'}>
                {tpl.isActive ? tCommon('active') : tCommon('inactive')}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-3">
              {tpl.bodyTemplate.length > 100
                ? `${tpl.bodyTemplate.slice(0, 100)}...`
                : tpl.bodyTemplate}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function NotificationsPage() {
  const t = useTranslations('notificationsPage');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
      </div>

      <Tabs defaultValue="messages">
        <TabsList>
          <TabsTrigger value="messages">{t('messagesTab')}</TabsTrigger>
          <TabsTrigger value="templates">{t('templatesTab')}</TabsTrigger>
        </TabsList>

        <TabsContent value="messages">
          <MessagesTab />
        </TabsContent>

        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
