'use client';

import { useTranslations } from 'next-intl';
import { useForm, useFieldArray, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Trash2, Plus } from 'lucide-react';

const CURRENCIES = ['USD', 'UAH', 'EUR', 'GBP'] as const;

const variantSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  sku: z.string().min(1, 'SKU is required').max(100),
  attributes: z
    .array(
      z.object({
        definitionId: z.string(),
        value: z.string(),
      }),
    )
    .optional(),
  prices: z
    .array(
      z.object({
        currencyCode: z.string().min(1, 'Currency is required'),
        amount: z
          .string()
          .min(1, 'Amount is required')
          .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, 'Must be a positive number'),
      }),
    )
    .min(1, 'At least one price is required'),
  initialStock: z.coerce.number().int().min(0).optional(),
  warehouseId: z.string().optional(),
});

export type VariantFormValues = z.infer<typeof variantSchema>;

interface AttributeDefinition {
  id: string;
  name: string;
  slug: string;
  type: string;
  isRequired?: boolean;
  options: Array<{ id: string; value: string; label: string }>;
}

export interface WarehouseOption {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

interface VariantFormProps {
  onSubmit: (values: VariantFormValues) => Promise<void>;
  isLoading?: boolean;
  attributeDefinitions?: AttributeDefinition[];
  defaultValues?: VariantFormValues;
  warehouses?: readonly WarehouseOption[];
  variantId?: string;
}

function buildVariantSchema(definitions: AttributeDefinition[]) {
  const requiredIds = new Set(definitions.filter((d) => d.isRequired).map((d) => d.id));
  if (requiredIds.size === 0) return variantSchema;

  return variantSchema.superRefine((data, ctx) => {
    for (const attr of data.attributes ?? []) {
      if (requiredIds.has(attr.definitionId) && !attr.value) {
        const index = (data.attributes ?? []).indexOf(attr);
        const def = definitions.find((d) => d.id === attr.definitionId);
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${def?.name ?? 'Attribute'} is required`,
          path: ['attributes', index, 'value'],
        });
      }
    }
  });
}

export function VariantForm({
  onSubmit,
  isLoading = false,
  attributeDefinitions = [],
  defaultValues,
  warehouses = [],
  variantId,
}: VariantFormProps) {
  const t = useTranslations('products');
  const tCommon = useTranslations('common');
  const tInventory = useTranslations('inventory');

  const isEditMode = Boolean(defaultValues);
  const schema = buildVariantSchema(attributeDefinitions);

  const form = useForm<VariantFormValues>({
    resolver: zodResolver(schema) as Resolver<VariantFormValues>,
    defaultValues: defaultValues ?? {
      name: '',
      sku: '',
      attributes: attributeDefinitions.map((def) => ({
        definitionId: def.id,
        value: '',
      })),
      prices: [{ currencyCode: 'USD', amount: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'prices',
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {variantId && (
          <div className="space-y-2">
            <label className="text-sm font-medium">ID</label>
            <Input value={variantId} disabled className="bg-muted font-mono text-xs" />
          </div>
        )}

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('variantName')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="sku"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('sku')}</FormLabel>
              <FormControl>
                <Input
                  placeholder="PROD-001"
                  {...field}
                  readOnly={isEditMode}
                  className={isEditMode ? 'bg-muted' : ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {attributeDefinitions.length > 0 && (
          <div className="space-y-3">
            {attributeDefinitions.map((def, index) => (
              <FormField
                key={def.id}
                control={form.control}
                name={`attributes.${index}.value`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>
                      {def.name}
                      {def.isRequired && <span className="text-destructive ml-1">*</span>}
                    </FormLabel>
                    <Select onValueChange={f.onChange} value={f.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('selectAttributeValue')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {def.options.map((opt) => (
                          <SelectItem key={opt.id} value={opt.value}>
                            {opt.label || opt.value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <FormLabel>{t('price')}</FormLabel>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ currencyCode: 'USD', amount: '' })}
            >
              <Plus className="mr-1 h-3 w-3" />
              {t('addPrice')}
            </Button>
          </div>

          {fields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-2">
              <FormField
                control={form.control}
                name={`prices.${index}.currencyCode`}
                render={({ field: f }) => (
                  <FormItem className="w-28">
                    <Select onValueChange={f.onChange} value={f.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('currency')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name={`prices.${index}.amount`}
                render={({ field: f }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input type="number" step="0.01" min="0" placeholder="29.99" {...f} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {fields.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 shrink-0"
                  onClick={() => remove(index)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
          {form.formState.errors.prices?.root && (
            <p className="text-sm text-destructive">{form.formState.errors.prices.root.message}</p>
          )}
        </div>

        {!isEditMode && warehouses.length > 0 && (
          <div className="space-y-3 rounded-lg border p-3">
            <p className="text-sm font-medium">{tInventory('initialStock')}</p>
            <div className="flex items-start gap-2">
              <FormField
                control={form.control}
                name="warehouseId"
                render={({ field: f }) => (
                  <FormItem className="flex-1">
                    <Select onValueChange={f.onChange} value={f.value ?? ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={tInventory('warehouse')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {warehouses.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.name} ({w.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="initialStock"
                render={({ field: f }) => (
                  <FormItem className="w-28">
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        placeholder={tInventory('quantity')}
                        {...f}
                        value={f.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">{tInventory('initialStockHint')}</p>
          </div>
        )}

        {!isEditMode && warehouses.length === 0 && (
          <p className="text-xs text-muted-foreground">{tInventory('noWarehouseHint')}</p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '...' : tCommon('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
