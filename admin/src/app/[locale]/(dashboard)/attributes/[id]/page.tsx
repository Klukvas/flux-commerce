'use client';

import { useState, useCallback, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { z } from 'zod';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { handleMutationResult } from '@/lib/utils/result';
import {
  AttributeDefinitionForm,
  type AttributeFormValues,
} from '@/components/forms/attribute-definition-form';
import {
  ATTRIBUTE_DEFINITION_QUERY,
  UPDATE_ATTRIBUTE_DEFINITION_MUTATION,
  CREATE_ATTRIBUTE_OPTION_MUTATION,
  DELETE_ATTRIBUTE_OPTION_MUTATION,
} from '@/operations/attributes';

interface AttributeOption {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly position: number;
}

interface AttributeDefinition {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly type: string;
  readonly description: string | null;
  readonly isFilterable: boolean;
  readonly unit: string | null;
  readonly validationRules: unknown;
  readonly options: ReadonlyArray<AttributeOption>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const SELECTABLE_TYPES = ['SELECT', 'MULTI_SELECT'];

const optionSchema = z.object({
  value: z.string().min(1, 'Value is required'),
  label: z.string().min(1, 'Label is required'),
  position: z.coerce.number().int().default(0),
});

type OptionFormValues = z.infer<typeof optionSchema>;

export default function AttributeDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const t = useTranslations('attributes');
  const tCommon = useTranslations('common');
  const locale = useLocale();

  const [addOptionOpen, setAddOptionOpen] = useState(false);
  const [deleteOptionTarget, setDeleteOptionTarget] = useState<string | null>(null);

  const [{ data, fetching }, reexecuteQuery] = useQuery({
    query: ATTRIBUTE_DEFINITION_QUERY,
    variables: { id },
  });

  const [{ fetching: updating }, executeUpdate] = useMutation(UPDATE_ATTRIBUTE_DEFINITION_MUTATION);
  const [{ fetching: creatingOption }, executeCreateOption] = useMutation(
    CREATE_ATTRIBUTE_OPTION_MUTATION,
  );
  const [{ fetching: deletingOption }, executeDeleteOption] = useMutation(
    DELETE_ATTRIBUTE_OPTION_MUTATION,
  );

  const definition: AttributeDefinition | null = data?.attributeDefinition ?? null;

  const isSelectType = definition ? SELECTABLE_TYPES.includes(definition.type) : false;

  const handleUpdate = useCallback(
    async (values: AttributeFormValues) => {
      const input = {
        name: values.name,
        isFilterable: values.isFilterable,
      };

      const result = await executeUpdate({ id, input });
      handleMutationResult(result.data?.updateAttributeDefinition, {
        successType: 'UpdateAttributeDefinitionSuccess',
        successMessage: t('attributeUpdated'),
        onSuccess: () => {
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [id, executeUpdate, t, reexecuteQuery],
  );

  const handleCreateOption = useCallback(
    async (values: OptionFormValues) => {
      const input = {
        value: values.value,
        label: values.label,
        position: values.position,
      };

      const result = await executeCreateOption({ definitionId: id, input });
      handleMutationResult(result.data?.createAttributeOption, {
        successType: 'CreateAttributeOptionSuccess',
        successMessage: t('optionCreated'),
        onSuccess: () => {
          setAddOptionOpen(false);
          reexecuteQuery({ requestPolicy: 'network-only' });
        },
      });
    },
    [id, executeCreateOption, t, reexecuteQuery],
  );

  const handleDeleteOption = useCallback(async () => {
    if (!deleteOptionTarget) return;

    const result = await executeDeleteOption({ id: deleteOptionTarget });
    handleMutationResult(result.data?.deleteAttributeOption, {
      successType: 'DeleteAttributeOptionSuccess',
      successMessage: t('optionDeleted'),
      onSuccess: () => {
        setDeleteOptionTarget(null);
        reexecuteQuery({ requestPolicy: 'network-only' });
      },
    });
  }, [deleteOptionTarget, executeDeleteOption, t, reexecuteQuery]);

  if (fetching) return <LoadingSkeleton variant="form" />;

  if (!definition) {
    return (
      <div className="space-y-4">
        <Link
          href={`/${locale}/attributes`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {tCommon('back')}
        </Link>
        <p className="text-muted-foreground">{tCommon('noData')}</p>
      </div>
    );
  }

  const formDefaults: Partial<AttributeFormValues> = {
    name: definition.name,
    slug: definition.slug,
    type: definition.type as AttributeFormValues['type'],
    description: definition.description ?? '',
    isFilterable: definition.isFilterable,
    unit: definition.unit ?? '',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href={`/${locale}/attributes`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {tCommon('back')}
        </Link>
        <h1 className="text-2xl font-bold">{t('editAttribute')}</h1>
      </div>

      <AttributeDefinitionForm
        defaultValues={formDefaults}
        onSubmit={handleUpdate}
        isLoading={updating}
        isEdit
      />

      {isSelectType && (
        <OptionsSection
          options={definition.options}
          onAddClick={() => setAddOptionOpen(true)}
          onDeleteClick={setDeleteOptionTarget}
          t={t}
          tCommon={tCommon}
        />
      )}

      {isSelectType && (
        <AddOptionDialog
          open={addOptionOpen}
          onOpenChange={setAddOptionOpen}
          isLoading={creatingOption}
          onSubmit={handleCreateOption}
          t={t}
        />
      )}

      <ConfirmDialog
        open={!!deleteOptionTarget}
        onOpenChange={(open) => !open && setDeleteOptionTarget(null)}
        title={t('deleteOption')}
        description={t('deleteOptionDescription')}
        loading={deletingOption}
        onConfirm={handleDeleteOption}
      />
    </div>
  );
}

function OptionsSection({
  options,
  onAddClick,
  onDeleteClick,
  t,
  tCommon,
}: {
  readonly options: ReadonlyArray<AttributeOption>;
  readonly onAddClick: () => void;
  readonly onDeleteClick: (id: string) => void;
  readonly t: ReturnType<typeof useTranslations<'attributes'>>;
  readonly tCommon: ReturnType<typeof useTranslations<'common'>>;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t('options')}</CardTitle>
        <Button size="sm" onClick={onAddClick}>
          <Plus className="mr-2 h-4 w-4" />
          {t('addOption')}
        </Button>
      </CardHeader>
      <CardContent>
        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{tCommon('noData')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('optionValue')}</TableHead>
                <TableHead>{t('optionLabel')}</TableHead>
                <TableHead>{tCommon('sortOrder')}</TableHead>
                <TableHead className="w-[60px]">{tCommon('actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {options.map((option) => (
                <TableRow key={option.id}>
                  <TableCell className="font-medium">{option.value}</TableCell>
                  <TableCell>{option.label}</TableCell>
                  <TableCell>{option.position}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-destructive"
                      onClick={() => onDeleteClick(option.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function AddOptionDialog({
  open,
  onOpenChange,
  isLoading,
  onSubmit,
  t,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: OptionFormValues) => Promise<void>;
  readonly t: ReturnType<typeof useTranslations<'attributes'>>;
}) {
  const tCommon = useTranslations('common');

  const form = useForm<OptionFormValues>({
    resolver: zodResolver(optionSchema) as Resolver<OptionFormValues>,
    defaultValues: {
      value: '',
      label: '',
      position: 0,
    },
  });

  useEffect(() => {
    if (!open) form.reset();
  }, [open, form]);

  const handleSubmit = async (values: OptionFormValues) => {
    await onSubmit(values);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('addOption')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('optionValue')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('optionLabel')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="position"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('sortOrder')}</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} />
                  </FormControl>
                  <FormMessage />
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
