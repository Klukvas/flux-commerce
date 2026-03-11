'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Settings, Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  ALL_SETTINGS_QUERY,
  UPDATE_SETTING_MUTATION,
  DELETE_SETTING_MUTATION,
} from '@/operations/settings';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface StoreSetting {
  readonly id: string;
  readonly key: string;
  readonly value: unknown;
  readonly group: string;
  readonly isPublic: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface EditTarget {
  readonly key: string;
  readonly value: string;
  readonly group: string;
  readonly isPublic: boolean;
}

// ── Schema ──────────────────────────────────────────────────────────────────

const settingSchema = z.object({
  key: z.string().min(1).max(255),
  value: z.string().min(1),
  group: z.string().optional().or(z.literal('')),
  isPublic: z.boolean().default(false),
});

type SettingFormValues = z.infer<typeof settingSchema>;

// ── Helpers ─────────────────────────────────────────────────────────────────

function formatSettingValue(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function parseSettingValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const t = useTranslations('settingsPage');
  const tCommon = useTranslations('common');

  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteKey, setDeleteKey] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: ALL_SETTINGS_QUERY,
  });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_SETTING_MUTATION);
  const [{ fetching: deleting }, executeDelete] = useMutation(DELETE_SETTING_MUTATION);

  const settings: ReadonlyArray<StoreSetting> = useMemo(() => data?.allSettings ?? [], [data]);

  const groups: ReadonlyArray<string> = useMemo(
    () => [...new Set(settings.map((s) => s.group))].sort(),
    [settings],
  );

  const filteredSettings: ReadonlyArray<StoreSetting> = useMemo(
    () => (selectedGroup === null ? settings : settings.filter((s) => s.group === selectedGroup)),
    [settings, selectedGroup],
  );

  const groupedSettings: ReadonlyMap<string, ReadonlyArray<StoreSetting>> = useMemo(() => {
    const map = new Map<string, StoreSetting[]>();
    for (const setting of filteredSettings) {
      const existing = map.get(setting.group);
      if (existing) {
        existing.push(setting);
      } else {
        map.set(setting.group, [setting]);
      }
    }
    return map;
  }, [filteredSettings]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleGroupChange = useCallback((value: string) => {
    setSelectedGroup(value === 'all' ? null : value);
  }, []);

  const handleOpenEdit = useCallback((setting: StoreSetting) => {
    setEditTarget({
      key: setting.key,
      value: formatSettingValue(setting.value),
      group: setting.group,
      isPublic: setting.isPublic,
    });
  }, []);

  const handleCreateSubmit = useCallback(
    async (values: SettingFormValues) => {
      const input = {
        key: values.key,
        value: parseSettingValue(values.value),
        group: values.group || undefined,
        isPublic: values.isPublic,
      };

      const result = await executeUpdate({ input });
      if (result.data?.updateSetting) {
        toast.success(t('settingCreated'));
        setCreateOpen(false);
        reexecuteQuery({ requestPolicy: 'network-only' });
      } else if (result.error) {
        toast.error(result.error.message);
      }
    },
    [executeUpdate, t, reexecuteQuery],
  );

  const handleEditSubmit = useCallback(
    async (values: SettingFormValues) => {
      const input = {
        key: values.key,
        value: parseSettingValue(values.value),
        group: values.group || undefined,
        isPublic: values.isPublic,
      };

      const result = await executeUpdate({ input });
      if (result.data?.updateSetting) {
        toast.success(t('settingUpdated'));
        setEditTarget(null);
        reexecuteQuery({ requestPolicy: 'network-only' });
      } else if (result.error) {
        toast.error(result.error.message);
      }
    },
    [executeUpdate, t, reexecuteQuery],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteKey) return;

    const result = await executeDelete({ key: deleteKey });
    if (result.data?.deleteSetting !== undefined) {
      toast.success(t('settingDeleted'));
      setDeleteKey(null);
      reexecuteQuery({ requestPolicy: 'network-only' });
    } else if (result.error) {
      toast.error(result.error.message);
    }
  }, [deleteKey, executeDelete, t, reexecuteQuery]);

  // ── Loading ───────────────────────────────────────────────────────────────

  if (fetching) return <LoadingSkeleton />;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('addSetting')}
        </Button>
      </div>

      {/* Group filter */}
      <div className="flex items-center gap-4">
        <Select value={selectedGroup ?? 'all'} onValueChange={handleGroupChange}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder={t('allGroups')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allGroups')}</SelectItem>
            {groups.map((group) => (
              <SelectItem key={group} value={group}>
                {group}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Settings grouped by group */}
      {settings.length === 0 ? (
        <EmptyState
          icon={Settings}
          title={t('noSettings')}
          description={t('noSettingsDescription')}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('addSetting')}
            </Button>
          }
        />
      ) : (
        <SettingsGroupList
          groupedSettings={groupedSettings}
          onEdit={handleOpenEdit}
          onDelete={setDeleteKey}
        />
      )}

      {/* Create dialog */}
      <SettingFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t('addSetting')}
        isLoading={updating}
        onSubmit={handleCreateSubmit}
      />

      {/* Edit dialog */}
      <SettingFormDialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        title={t('editSetting')}
        defaultValues={
          editTarget
            ? {
                key: editTarget.key,
                value: editTarget.value,
                group: editTarget.group,
                isPublic: editTarget.isPublic,
              }
            : undefined
        }
        isEdit
        isLoading={updating}
        onSubmit={handleEditSubmit}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteKey}
        onOpenChange={(open) => {
          if (!open) setDeleteKey(null);
        }}
        title={t('deleteSetting')}
        description={t('deleteSettingDescription')}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

// ── Settings Group List ─────────────────────────────────────────────────────

function SettingsGroupList({
  groupedSettings,
  onEdit,
  onDelete,
}: {
  readonly groupedSettings: ReadonlyMap<string, ReadonlyArray<StoreSetting>>;
  readonly onEdit: (setting: StoreSetting) => void;
  readonly onDelete: (key: string) => void;
}) {
  const t = useTranslations('settingsPage');
  const tCommon = useTranslations('common');

  return (
    <div className="space-y-6">
      {Array.from(groupedSettings.entries()).map(([group, groupSettings]) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base">{group}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <div className="grid grid-cols-5 gap-4 border-b p-4 text-sm font-medium text-muted-foreground">
                <span>{t('key')}</span>
                <span className="col-span-2">{t('value')}</span>
                <span>{t('visibility')}</span>
                <span />
              </div>
              {groupSettings.map((setting) => (
                <div
                  key={setting.id}
                  className="grid grid-cols-5 gap-4 border-b p-4 text-sm last:border-b-0"
                >
                  <div>
                    <Badge variant="outline" className="font-mono">
                      {setting.key}
                    </Badge>
                  </div>
                  <span className="col-span-2 truncate text-muted-foreground">
                    {formatSettingValue(setting.value)}
                  </span>
                  <div>
                    <Badge variant={setting.isPublic ? 'default' : 'secondary'}>
                      {setting.isPublic ? t('public') : t('private')}
                    </Badge>
                  </div>
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={tCommon('edit')}
                      onClick={() => onEdit(setting)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={tCommon('delete')}
                      onClick={() => onDelete(setting.key)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Setting Form Dialog ─────────────────────────────────────────────────────

function SettingFormDialog({
  open,
  onOpenChange,
  title,
  defaultValues,
  isEdit = false,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly defaultValues?: Partial<SettingFormValues>;
  readonly isEdit?: boolean;
  readonly isLoading: boolean;
  readonly onSubmit: (values: SettingFormValues) => Promise<void>;
}) {
  const t = useTranslations('settingsPage');
  const tCommon = useTranslations('common');

  const form = useForm<SettingFormValues>({
    resolver: zodResolver(settingSchema) as Resolver<SettingFormValues>,
    defaultValues: defaultValues ?? {
      key: '',
      value: '',
      group: '',
      isPublic: false,
    },
    values: defaultValues
      ? {
          key: defaultValues.key ?? '',
          value: defaultValues.value ?? '',
          group: defaultValues.group ?? '',
          isPublic: defaultValues.isPublic ?? false,
        }
      : undefined,
  });

  const handleSubmit = useCallback(
    async (values: SettingFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="key"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('key')}</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isEdit} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('value')}</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormDescription>{t('valueDescription')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="group"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('group')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isPublic"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>{t('isPublic')}</FormLabel>
                    <FormDescription>{t('isPublicDescription')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? '...' : tCommon('save')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
