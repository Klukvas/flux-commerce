'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Pencil, Trash, Webhook, Eye, Copy } from 'lucide-react';
import {
  WEBHOOK_SUBSCRIPTIONS_QUERY,
  CREATE_WEBHOOK_SUBSCRIPTION_MUTATION,
  UPDATE_WEBHOOK_SUBSCRIPTION_MUTATION,
  DELETE_WEBHOOK_SUBSCRIPTION_MUTATION,
} from '@/operations/webhooks';
import { handleMutationResult } from '@/lib/utils/result';
import { useDataTable } from '@/lib/hooks/use-data-table';
import { formatDate } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/shared/data-table/data-table';
import { DataTableToolbar } from '@/components/shared/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { WebhookForm, type WebhookFormValues } from '@/components/forms/webhook-form';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';

interface WebhookRow {
  readonly id: string;
  readonly url: string;
  readonly eventTypes: ReadonlyArray<string>;
  readonly isActive: boolean;
  readonly description: string | null;
  readonly createdAt: string;
}

interface EditTarget {
  readonly id: string;
  readonly defaultValues: Partial<WebhookFormValues>;
}

export default function WebhooksPage() {
  const t = useTranslations('webhooksPage');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const locale = useLocale();

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: WEBHOOK_SUBSCRIPTIONS_QUERY,
  });

  const [{ fetching: creating }, executeCreate] = useMutation(CREATE_WEBHOOK_SUBSCRIPTION_MUTATION);
  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_WEBHOOK_SUBSCRIPTION_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_WEBHOOK_SUBSCRIPTION_MUTATION);

  const webhooks: ReadonlyArray<WebhookRow> = useMemo(
    () => data?.webhookSubscriptions ?? [],
    [data],
  );

  const openEdit = useCallback((webhook: WebhookRow) => {
    setEditTarget({
      id: webhook.id,
      defaultValues: {
        url: webhook.url,
        eventTypes: [...webhook.eventTypes],
        description: webhook.description ?? '',
        isActive: webhook.isActive,
      },
    });
  }, []);

  const navigateToDetail = useCallback(
    (id: string) => {
      router.push(`/${locale}/webhooks/${id}`);
    },
    [router, locale],
  );

  const handleCopySecret = useCallback(async () => {
    if (!newSecret) return;
    await navigator.clipboard.writeText(newSecret);
  }, [newSecret]);

  const columns: ColumnDef<WebhookRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'url',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('url')} />,
        cell: ({ row }) => (
          <span className="font-medium truncate max-w-[300px] block">{row.original.url}</span>
        ),
      },
      {
        accessorKey: 'eventTypes',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('eventTypes')} />,
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.eventTypes.map((eventType) => (
              <Badge key={eventType} variant="outline">
                {eventType}
              </Badge>
            ))}
          </div>
        ),
      },
      {
        accessorKey: 'isActive',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('isActive')} />,
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'default' : 'secondary'}>
            {row.original.isActive ? tCommon('yes') : tCommon('no')}
          </Badge>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={tCommon('created')} />
        ),
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.original.createdAt)}</span>
        ),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0" aria-label={tCommon('actions')}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => navigateToDetail(row.original.id)}>
                <Eye className="mr-2 h-4 w-4" />
                {t('viewDetail')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openEdit(row.original)}>
                <Pencil className="mr-2 h-4 w-4" />
                {tCommon('edit')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setDeleteTarget(row.original.id)}
              >
                <Trash className="mr-2 h-4 w-4" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tCommon, openEdit, navigateToDetail],
  );

  const { table } = useDataTable({
    data: webhooks as WebhookRow[],
    columns,
  });

  const handleCreate = useCallback(
    async (values: WebhookFormValues) => {
      const input = {
        url: values.url,
        eventTypes: values.eventTypes,
        description: values.description || undefined,
      };

      let result;
      try {
        result = await executeCreate({ input });
      } catch {
        toast.error(tCommon('error'));
        return;
      }
      if (result.error) {
        toast.error(tCommon('error'));
        return;
      }
      handleMutationResult(result.data?.createWebhookSubscription, {
        successType: 'WebhookSubscriptionSuccess',
        successMessage: t('webhookCreated'),
        onSuccess: (data: Record<string, unknown>) => {
          setCreateOpen(false);
          const secret = data.secret as string | undefined;
          if (secret) {
            setNewSecret(secret);
          }
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreate, t, reexecuteQuery],
  );

  const handleUpdate = useCallback(
    async (values: WebhookFormValues) => {
      if (!editTarget) return;

      const input = {
        id: editTarget.id,
        url: values.url,
        eventTypes: values.eventTypes,
        description: values.description || undefined,
        isActive: values.isActive,
      };

      let result;
      try {
        result = await executeUpdate({ input });
      } catch {
        toast.error(tCommon('error'));
        return;
      }
      if (result.error) {
        toast.error(tCommon('error'));
        return;
      }
      handleMutationResult(result.data?.updateWebhookSubscription, {
        successType: 'WebhookSubscriptionSuccess',
        successMessage: t('webhookUpdated'),
        onSuccess: () => {
          setEditTarget(null);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [editTarget, executeUpdate, t, reexecuteQuery],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;

    let result;
    try {
      result = await executeDelete({ id: deleteTarget });
    } catch {
      toast.error(tCommon('error'));
      return;
    }
    if (result.error) {
      toast.error(tCommon('error'));
      return;
    }
    handleMutationResult(result.data?.deleteWebhookSubscription, {
      successType: 'DeleteWebhookSuccess',
      successMessage: t('webhookDeleted'),
      onSuccess: () => {
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
    setDeleteTarget(null);
  }, [deleteTarget, executeDelete, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton />;

  if (webhooks.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <EmptyState
          icon={Webhook}
          title={t('noWebhooks')}
          description={t('noWebhooksDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newWebhook')}
            </Button>
          }
        />
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('newWebhook')}</DialogTitle>
            </DialogHeader>
            <WebhookForm onSubmit={handleCreate} isLoading={creating} />
          </DialogContent>
        </Dialog>
        <SecretDialog
          secret={newSecret}
          onClose={() => setNewSecret(null)}
          onCopy={handleCopySecret}
          labels={{
            title: t('secretTitle'),
            warning: t('secretWarning'),
            copy: t('copySecret'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newWebhook')}
        </Button>
      </div>

      <DataTable table={table} toolbar={<DataTableToolbar table={table} searchColumn="url" />} />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('newWebhook')}</DialogTitle>
          </DialogHeader>
          <WebhookForm onSubmit={handleCreate} isLoading={creating} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editWebhook')}</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <WebhookForm
              defaultValues={editTarget.defaultValues}
              onSubmit={handleUpdate}
              isLoading={updating}
              isEdit
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteWebhook')}
        description={t('deleteWebhookDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />

      <SecretDialog
        secret={newSecret}
        onClose={() => setNewSecret(null)}
        onCopy={handleCopySecret}
        labels={{
          title: t('secretTitle'),
          warning: t('secretWarning'),
          copy: t('copySecret'),
        }}
      />
    </div>
  );
}

interface SecretDialogLabels {
  readonly title: string;
  readonly warning: string;
  readonly copy: string;
}

function SecretDialog({
  secret,
  onClose,
  onCopy,
  labels,
}: {
  readonly secret: string | null;
  readonly onClose: () => void;
  readonly onCopy: () => void;
  readonly labels: SecretDialogLabels;
}) {
  return (
    <Dialog open={!!secret} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-md bg-muted p-4">
            <code className="text-sm break-all">{secret}</code>
          </div>
          <p className="text-sm text-destructive font-medium">{labels.warning}</p>
          <div className="flex justify-end">
            <Button variant="outline" onClick={onCopy}>
              <Copy className="mr-2 h-4 w-4" />
              {labels.copy}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
