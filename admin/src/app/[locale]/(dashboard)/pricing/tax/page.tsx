'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Receipt, Globe, Calculator } from 'lucide-react';
import {
  TAX_CATEGORIES_QUERY,
  TAX_ZONES_QUERY,
  TAX_RATES_QUERY,
  CREATE_TAX_CATEGORY_MUTATION,
  CREATE_TAX_ZONE_MUTATION,
  CREATE_TAX_RATE_MUTATION,
} from '@/operations/pricing';
import { handleMutationResult } from '@/lib/utils/result';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface TaxCategory {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly isDefault: boolean;
}

interface TaxZone {
  readonly id: string;
  readonly name: string;
  readonly countryCodes: ReadonlyArray<string>;
  readonly stateCodes: ReadonlyArray<string> | null;
  readonly postalCodePattern: string | null;
}

interface TaxRate {
  readonly id: string;
  readonly taxCategoryId: string;
  readonly taxZoneId: string;
  readonly name: string;
  readonly rate: number;
  readonly isCompound: boolean;
  readonly priority: number;
}

// ── Schemas ─────────────────────────────────────────────────────────────────

const categorySchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  isDefault: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

const zoneSchema = z.object({
  name: z.string().min(1).max(255),
  countryCodes: z.string().min(1),
  stateCodes: z.string().optional(),
  postalCodePattern: z.string().optional(),
});

type ZoneFormValues = z.infer<typeof zoneSchema>;

const rateSchema = z.object({
  name: z.string().min(1).max(255),
  rate: z.coerce.number().min(0).max(1),
  taxCategoryId: z.string().min(1),
  taxZoneId: z.string().min(1),
  isCompound: z.boolean(),
  priority: z.coerce.number().int().min(0),
});

type RateFormValues = z.infer<typeof rateSchema>;

// ── Page ────────────────────────────────────────────────────────────────────

export default function TaxConfigPage() {
  const t = useTranslations('taxConfig');
  const tCommon = useTranslations('common');

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);

  const [{ data: catData, fetching: catFetching }, reexecuteCategories] = useQuery({
    query: TAX_CATEGORIES_QUERY,
  });
  const [{ data: zoneData, fetching: zoneFetching }, reexecuteZones] = useQuery({
    query: TAX_ZONES_QUERY,
  });
  const [{ data: rateData, fetching: rateFetching }, reexecuteRates] = useQuery({
    query: TAX_RATES_QUERY,
  });

  const [{ fetching: creatingCategory }, executeCreateCategory] = useMutation(
    CREATE_TAX_CATEGORY_MUTATION,
  );
  const [{ fetching: creatingZone }, executeCreateZone] = useMutation(CREATE_TAX_ZONE_MUTATION);
  const [{ fetching: creatingRate }, executeCreateRate] = useMutation(CREATE_TAX_RATE_MUTATION);

  const categories: ReadonlyArray<TaxCategory> = useMemo(
    () => catData?.taxCategories ?? [],
    [catData],
  );

  const zones: ReadonlyArray<TaxZone> = useMemo(() => zoneData?.taxZones ?? [], [zoneData]);

  const rates: ReadonlyArray<TaxRate> = useMemo(() => rateData?.taxRates ?? [], [rateData]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const zoneMap = useMemo(() => new Map(zones.map((z) => [z.id, z.name])), [zones]);

  const handleCreateCategory = useCallback(
    async (values: CategoryFormValues) => {
      const input = {
        name: values.name,
        description: values.description || undefined,
        isDefault: values.isDefault,
      };

      const result = await executeCreateCategory({ input });
      handleMutationResult(result.data?.createTaxCategory, {
        successType: 'CreateTaxCategorySuccess',
        successMessage: t('categoryCreated'),
        onSuccess: () => {
          setCategoryOpen(false);
          reexecuteCategories({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateCategory, t, reexecuteCategories],
  );

  const handleCreateZone = useCallback(
    async (values: ZoneFormValues) => {
      const countryCodes = values.countryCodes
        .split(',')
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

      const stateCodes = values.stateCodes
        ? values.stateCodes
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        : undefined;

      const input = {
        name: values.name,
        countryCodes,
        stateCodes: stateCodes && stateCodes.length > 0 ? stateCodes : undefined,
        postalCodePattern: values.postalCodePattern || undefined,
      };

      const result = await executeCreateZone({ input });
      handleMutationResult(result.data?.createTaxZone, {
        successType: 'CreateTaxZoneSuccess',
        successMessage: t('zoneCreated'),
        onSuccess: () => {
          setZoneOpen(false);
          reexecuteZones({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateZone, t, reexecuteZones],
  );

  const handleCreateRate = useCallback(
    async (values: RateFormValues) => {
      const input = {
        taxCategoryId: values.taxCategoryId,
        taxZoneId: values.taxZoneId,
        name: values.name,
        rate: values.rate,
        isCompound: values.isCompound,
        priority: values.priority,
      };

      const result = await executeCreateRate({ input });
      handleMutationResult(result.data?.createTaxRate, {
        successType: 'CreateTaxRateSuccess',
        successMessage: t('rateCreated'),
        onSuccess: () => {
          setRateOpen(false);
          reexecuteRates({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateRate, t, reexecuteRates],
  );

  const isLoading = catFetching || zoneFetching || rateFetching;

  if (isLoading) return <LoadingSkeleton variant="card" />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">{t('categories')}</TabsTrigger>
          <TabsTrigger value="zones">{t('zones')}</TabsTrigger>
          <TabsTrigger value="rates">{t('rates')}</TabsTrigger>
        </TabsList>

        <TabsContent value="categories">
          <CategoriesTab
            categories={categories}
            createOpen={categoryOpen}
            onCreateOpenChange={setCategoryOpen}
            creating={creatingCategory}
            onCreateCategory={handleCreateCategory}
          />
        </TabsContent>

        <TabsContent value="zones">
          <ZonesTab
            zones={zones}
            createOpen={zoneOpen}
            onCreateOpenChange={setZoneOpen}
            creating={creatingZone}
            onCreateZone={handleCreateZone}
          />
        </TabsContent>

        <TabsContent value="rates">
          <RatesTab
            rates={rates}
            categories={categories}
            zones={zones}
            categoryMap={categoryMap}
            zoneMap={zoneMap}
            createOpen={rateOpen}
            onCreateOpenChange={setRateOpen}
            creating={creatingRate}
            onCreateRate={handleCreateRate}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Categories Tab ──────────────────────────────────────────────────────────

function CategoriesTab({
  categories,
  createOpen,
  onCreateOpenChange,
  creating,
  onCreateCategory,
}: {
  readonly categories: ReadonlyArray<TaxCategory>;
  readonly createOpen: boolean;
  readonly onCreateOpenChange: (open: boolean) => void;
  readonly creating: boolean;
  readonly onCreateCategory: (values: CategoryFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');
  const tCommon = useTranslations('common');

  if (categories.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Receipt}
          title={t('noCategories')}
          description={t('noCategoriesDescription')}
          action={
            <Button onClick={() => onCreateOpenChange(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newCategory')}
            </Button>
          }
        />
        <CreateCategoryDialog
          open={createOpen}
          onOpenChange={onCreateOpenChange}
          isLoading={creating}
          onSubmit={onCreateCategory}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => onCreateOpenChange(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newCategory')}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <Card key={category.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {category.name}
                {category.isDefault && <Badge>{t('isDefault')}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{category.description ?? '-'}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <CreateCategoryDialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        isLoading={creating}
        onSubmit={onCreateCategory}
      />
    </div>
  );
}

function CreateCategoryDialog({
  open,
  onOpenChange,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: CategoryFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');
  const tCommon = useTranslations('common');

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema) as Resolver<CategoryFormValues>,
    defaultValues: {
      name: '',
      description: '',
      isDefault: false,
    },
  });

  const handleSubmit = useCallback(
    async (values: CategoryFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newCategory')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('categoryName')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tCommon('description')}</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <FormLabel>{t('isDefault')}</FormLabel>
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

// ── Zones Tab ───────────────────────────────────────────────────────────────

function ZonesTab({
  zones,
  createOpen,
  onCreateOpenChange,
  creating,
  onCreateZone,
}: {
  readonly zones: ReadonlyArray<TaxZone>;
  readonly createOpen: boolean;
  readonly onCreateOpenChange: (open: boolean) => void;
  readonly creating: boolean;
  readonly onCreateZone: (values: ZoneFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');

  if (zones.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Globe}
          title={t('noZones')}
          description={t('noZonesDescription')}
          action={
            <Button onClick={() => onCreateOpenChange(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newZone')}
            </Button>
          }
        />
        <CreateZoneDialog
          open={createOpen}
          onOpenChange={onCreateOpenChange}
          isLoading={creating}
          onSubmit={onCreateZone}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => onCreateOpenChange(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newZone')}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {zones.map((zone) => (
          <Card key={zone.id}>
            <CardHeader>
              <CardTitle>{zone.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {zone.countryCodes.map((code) => (
                  <Badge key={code} variant="outline">
                    {code}
                  </Badge>
                ))}
              </div>
              {zone.stateCodes && zone.stateCodes.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {zone.stateCodes.map((code) => (
                    <Badge key={code} variant="secondary">
                      {code}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <CreateZoneDialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        isLoading={creating}
        onSubmit={onCreateZone}
      />
    </div>
  );
}

function CreateZoneDialog({
  open,
  onOpenChange,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: ZoneFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');
  const tCommon = useTranslations('common');

  const form = useForm<ZoneFormValues>({
    resolver: zodResolver(zoneSchema) as Resolver<ZoneFormValues>,
    defaultValues: {
      name: '',
      countryCodes: '',
      stateCodes: '',
      postalCodePattern: '',
    },
  });

  const handleSubmit = useCallback(
    async (values: ZoneFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newZone')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('zoneName')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="countryCodes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('countryCodes')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormDescription>{t('countryCodesHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="stateCodes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('stateCodes')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormDescription>{t('stateCodesHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="postalCodePattern"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('postalCodePattern')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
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

// ── Rates Tab ───────────────────────────────────────────────────────────────

function RatesTab({
  rates,
  categories,
  zones,
  categoryMap,
  zoneMap,
  createOpen,
  onCreateOpenChange,
  creating,
  onCreateRate,
}: {
  readonly rates: ReadonlyArray<TaxRate>;
  readonly categories: ReadonlyArray<TaxCategory>;
  readonly zones: ReadonlyArray<TaxZone>;
  readonly categoryMap: ReadonlyMap<string, string>;
  readonly zoneMap: ReadonlyMap<string, string>;
  readonly createOpen: boolean;
  readonly onCreateOpenChange: (open: boolean) => void;
  readonly creating: boolean;
  readonly onCreateRate: (values: RateFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');

  if (rates.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Calculator}
          title={t('noRates')}
          description={t('noRatesDescription')}
          action={
            <Button onClick={() => onCreateOpenChange(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newRate')}
            </Button>
          }
        />
        <CreateRateDialog
          open={createOpen}
          onOpenChange={onCreateOpenChange}
          isLoading={creating}
          categories={categories}
          zones={zones}
          onSubmit={onCreateRate}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => onCreateOpenChange(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('newRate')}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rates.map((rate) => (
          <Card key={rate.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {rate.name}
                {rate.isCompound && <Badge variant="secondary">{t('isCompound')}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>
                {t('rate')}: {`${(rate.rate * 100).toFixed(2)}%`}
              </p>
              <p>
                {t('taxCategory')}: {categoryMap.get(rate.taxCategoryId) ?? rate.taxCategoryId}
              </p>
              <p>
                {t('taxZone')}: {zoneMap.get(rate.taxZoneId) ?? rate.taxZoneId}
              </p>
              <p className="text-muted-foreground">
                {t('priority')}: {rate.priority}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <CreateRateDialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        isLoading={creating}
        categories={categories}
        zones={zones}
        onSubmit={onCreateRate}
      />
    </div>
  );
}

function CreateRateDialog({
  open,
  onOpenChange,
  isLoading,
  categories,
  zones,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly categories: ReadonlyArray<TaxCategory>;
  readonly zones: ReadonlyArray<TaxZone>;
  readonly onSubmit: (values: RateFormValues) => Promise<void>;
}) {
  const t = useTranslations('taxConfig');
  const tCommon = useTranslations('common');

  const form = useForm<RateFormValues>({
    resolver: zodResolver(rateSchema) as Resolver<RateFormValues>,
    defaultValues: {
      name: '',
      rate: 0,
      taxCategoryId: '',
      taxZoneId: '',
      isCompound: false,
      priority: 0,
    },
  });

  const handleSubmit = useCallback(
    async (values: RateFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newRate')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('rateName')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('rate')}</FormLabel>
                  <FormControl>
                    <Input type="number" step={0.01} min={0} max={1} {...field} />
                  </FormControl>
                  <FormDescription>{t('rateHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="taxCategoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('taxCategory')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('selectCategory')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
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
              name="taxZoneId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('taxZone')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('selectZone')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {zones.map((zone) => (
                        <SelectItem key={zone.id} value={zone.id}>
                          {zone.name}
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
              name="isCompound"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel>{t('isCompound')}</FormLabel>
                    <FormDescription>{t('compoundHint')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('priority')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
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
