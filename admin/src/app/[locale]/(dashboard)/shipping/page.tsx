'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, MapPin, Truck, DollarSign } from 'lucide-react';
import {
  SHIPPING_ZONES_QUERY,
  SHIPPING_METHODS_QUERY,
  SHIPPING_RATES_QUERY,
  CREATE_SHIPPING_ZONE_MUTATION,
  CREATE_SHIPPING_METHOD_MUTATION,
  CREATE_SHIPPING_RATE_MUTATION,
} from '@/operations/shipping';
import { handleMutationResult } from '@/lib/utils/result';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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

interface ShippingZone {
  readonly id: string;
  readonly name: string;
  readonly countryCodes: ReadonlyArray<string>;
  readonly stateCodes: ReadonlyArray<string>;
  readonly postalCodePatterns: ReadonlyArray<string>;
}

interface ShippingMethod {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly carrier: string | null;
  readonly isActive: boolean;
  readonly minDeliveryDays: number | null;
  readonly maxDeliveryDays: number | null;
}

interface ShippingRate {
  readonly id: string;
  readonly shippingMethodId: string;
  readonly shippingZoneId: string;
  readonly minOrderAmount: number | null;
  readonly maxOrderAmount: number | null;
  readonly price: number;
  readonly currencyCode: string;
}

// ── Zod Schemas ─────────────────────────────────────────────────────────────

const zoneSchema = z.object({
  name: z.string().min(1).max(100),
  countryCodes: z.string().min(1),
  stateCodes: z.string().optional().or(z.literal('')),
  postalCodePatterns: z.string().optional().or(z.literal('')),
});

type ZoneFormValues = z.infer<typeof zoneSchema>;

const methodSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional().or(z.literal('')),
  carrier: z.string().optional().or(z.literal('')),
  minDeliveryDays: z.coerce.number().int().min(0).optional(),
  maxDeliveryDays: z.coerce.number().int().min(0).optional(),
});

type MethodFormValues = z.infer<typeof methodSchema>;

const rateSchema = z.object({
  shippingMethodId: z.string().min(1),
  shippingZoneId: z.string().min(1),
  price: z.coerce.number().int().min(0),
  currencyCode: z.string().length(3),
  minOrderAmount: z.coerce.number().int().min(0).optional(),
  maxOrderAmount: z.coerce.number().int().min(0).optional(),
});

type RateFormValues = z.infer<typeof rateSchema>;

// ── Main Page ───────────────────────────────────────────────────────────────

export default function ShippingPage() {
  const t = useTranslations('shippingPage');
  const tCommon = useTranslations('common');

  const [zoneDialogOpen, setZoneDialogOpen] = useState(false);
  const [methodDialogOpen, setMethodDialogOpen] = useState(false);
  const [rateDialogOpen, setRateDialogOpen] = useState(false);

  const [{ data: zonesData, fetching: fetchingZones }, reexecuteZones] = useQuery({
    query: SHIPPING_ZONES_QUERY,
  });
  const [{ data: methodsData, fetching: fetchingMethods }, reexecuteMethods] = useQuery({
    query: SHIPPING_METHODS_QUERY,
  });
  const [{ data: ratesData, fetching: fetchingRates }, reexecuteRates] = useQuery({
    query: SHIPPING_RATES_QUERY,
  });

  const [{ fetching: creatingZone }, executeCreateZone] = useMutation(CREATE_SHIPPING_ZONE_MUTATION);
  const [{ fetching: creatingMethod }, executeCreateMethod] = useMutation(CREATE_SHIPPING_METHOD_MUTATION);
  const [{ fetching: creatingRate }, executeCreateRate] = useMutation(CREATE_SHIPPING_RATE_MUTATION);

  const zones: ReadonlyArray<ShippingZone> = useMemo(
    () => zonesData?.shippingZones ?? [],
    [zonesData],
  );

  const methods: ReadonlyArray<ShippingMethod> = useMemo(
    () => methodsData?.shippingMethods ?? [],
    [methodsData],
  );

  const rates: ReadonlyArray<ShippingRate> = useMemo(
    () => ratesData?.shippingRates ?? [],
    [ratesData],
  );

  const methodNameById = useMemo(
    () => new Map(methods.map((m) => [m.id, m.name])),
    [methods],
  );

  const zoneNameById = useMemo(
    () => new Map(zones.map((z) => [z.id, z.name])),
    [zones],
  );

  // ── Zone handlers ─────────────────────────────────────────────────────────

  const handleCreateZone = useCallback(
    async (values: ZoneFormValues) => {
      const input = {
        name: values.name,
        countryCodes: splitCommaSeparated(values.countryCodes),
        stateCodes: values.stateCodes
          ? splitCommaSeparated(values.stateCodes)
          : undefined,
        postalCodePatterns: values.postalCodePatterns
          ? splitCommaSeparated(values.postalCodePatterns)
          : undefined,
      };

      const result = await executeCreateZone({ input });
      handleMutationResult(result.data?.createShippingZone, {
        successType: 'CreateShippingZoneSuccess',
        successMessage: t('zoneCreated'),
        onSuccess: () => {
          setZoneDialogOpen(false);
          reexecuteZones({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateZone, t, reexecuteZones],
  );

  // ── Method handlers ───────────────────────────────────────────────────────

  const handleCreateMethod = useCallback(
    async (values: MethodFormValues) => {
      const input = {
        name: values.name,
        description: values.description || undefined,
        carrier: values.carrier || undefined,
        minDeliveryDays: values.minDeliveryDays ?? undefined,
        maxDeliveryDays: values.maxDeliveryDays ?? undefined,
      };

      const result = await executeCreateMethod({ input });
      handleMutationResult(result.data?.createShippingMethod, {
        successType: 'CreateShippingMethodSuccess',
        successMessage: t('methodCreated'),
        onSuccess: () => {
          setMethodDialogOpen(false);
          reexecuteMethods({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateMethod, t, reexecuteMethods],
  );

  // ── Rate handlers ─────────────────────────────────────────────────────────

  const handleCreateRate = useCallback(
    async (values: RateFormValues) => {
      const input = {
        shippingMethodId: values.shippingMethodId,
        shippingZoneId: values.shippingZoneId,
        price: values.price,
        currencyCode: values.currencyCode,
        minOrderAmount: values.minOrderAmount ?? undefined,
        maxOrderAmount: values.maxOrderAmount ?? undefined,
      };

      const result = await executeCreateRate({ input });
      handleMutationResult(result.data?.createShippingRate, {
        successType: 'CreateShippingRateSuccess',
        successMessage: t('rateCreated'),
        onSuccess: () => {
          setRateDialogOpen(false);
          reexecuteRates({ requestPolicy: 'network-only' });
        },
      });
    },
    [executeCreateRate, t, reexecuteRates],
  );

  // ── Loading ───────────────────────────────────────────────────────────────

  if (fetchingZones || fetchingMethods || fetchingRates) {
    return <LoadingSkeleton />;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <Tabs defaultValue="zones">
        <TabsList>
          <TabsTrigger value="zones">{t('zonesTab')}</TabsTrigger>
          <TabsTrigger value="methods">{t('methodsTab')}</TabsTrigger>
          <TabsTrigger value="rates">{t('ratesTab')}</TabsTrigger>
        </TabsList>

        {/* ── Zones Tab ────────────────────────────────────────────────────── */}
        <TabsContent value="zones" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setZoneDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newZone')}
            </Button>
          </div>

          {zones.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title={t('noZones')}
              description={t('noZonesDescription')}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {zones.map((zone) => (
                <Card key={zone.id}>
                  <CardHeader>
                    <CardTitle className="text-base">{zone.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {zone.countryCodes.map((code) => (
                        <Badge key={code} variant="outline">
                          {code}
                        </Badge>
                      ))}
                    </div>
                    {zone.stateCodes.length > 0 && (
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
          )}

          <ZoneDialog
            open={zoneDialogOpen}
            onOpenChange={setZoneDialogOpen}
            isLoading={creatingZone}
            onSubmit={handleCreateZone}
          />
        </TabsContent>

        {/* ── Methods Tab ──────────────────────────────────────────────────── */}
        <TabsContent value="methods" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setMethodDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newMethod')}
            </Button>
          </div>

          {methods.length === 0 ? (
            <EmptyState
              icon={Truck}
              title={t('noMethods')}
              description={t('noMethodsDescription')}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {methods.map((method) => (
                <Card key={method.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{method.name}</CardTitle>
                      <Badge variant={method.isActive ? 'default' : 'secondary'}>
                        {method.isActive ? tCommon('yes') : tCommon('no')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {method.description && (
                      <p className="text-sm text-muted-foreground">{method.description}</p>
                    )}
                    <div className="flex items-center gap-2">
                      {method.carrier && (
                        <Badge variant="outline">{method.carrier}</Badge>
                      )}
                      {(method.minDeliveryDays != null || method.maxDeliveryDays != null) && (
                        <span className="text-sm text-muted-foreground">
                          {method.minDeliveryDays ?? 0}&ndash;{method.maxDeliveryDays ?? '?'} {t('days')}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <MethodDialog
            open={methodDialogOpen}
            onOpenChange={setMethodDialogOpen}
            isLoading={creatingMethod}
            onSubmit={handleCreateMethod}
          />
        </TabsContent>

        {/* ── Rates Tab ────────────────────────────────────────────────────── */}
        <TabsContent value="rates" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setRateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('newRate')}
            </Button>
          </div>

          {rates.length === 0 ? (
            <EmptyState
              icon={DollarSign}
              title={t('noRates')}
              description={t('noRatesDescription')}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {rates.map((rate) => (
                <Card key={rate.id}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {methodNameById.get(rate.shippingMethodId) ?? rate.shippingMethodId}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {zoneNameById.get(rate.shippingZoneId) ?? rate.shippingZoneId}
                      </Badge>
                      <Badge variant="secondary">
                        {rate.price} {rate.currencyCode}
                      </Badge>
                    </div>
                    {(rate.minOrderAmount != null || rate.maxOrderAmount != null) && (
                      <p className="text-sm text-muted-foreground">
                        {rate.minOrderAmount != null && `${t('minOrderAmount')}: ${rate.minOrderAmount}`}
                        {rate.minOrderAmount != null && rate.maxOrderAmount != null && ' / '}
                        {rate.maxOrderAmount != null && `${t('maxOrderAmount')}: ${rate.maxOrderAmount}`}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <RateDialog
            open={rateDialogOpen}
            onOpenChange={setRateDialogOpen}
            isLoading={creatingRate}
            onSubmit={handleCreateRate}
            methods={methods}
            zones={zones}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Utility ─────────────────────────────────────────────────────────────────

function splitCommaSeparated(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// ── Zone Dialog ─────────────────────────────────────────────────────────────

function ZoneDialog({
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
  const t = useTranslations('shippingPage');
  const tCommon = useTranslations('common');

  const form = useForm<ZoneFormValues>({
    resolver: zodResolver(zoneSchema) as Resolver<ZoneFormValues>,
    defaultValues: {
      name: '',
      countryCodes: '',
      stateCodes: '',
      postalCodePatterns: '',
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
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="postalCodePatterns"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('postalCodePatterns')}</FormLabel>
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

// ── Method Dialog ───────────────────────────────────────────────────────────

function MethodDialog({
  open,
  onOpenChange,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: MethodFormValues) => Promise<void>;
}) {
  const t = useTranslations('shippingPage');
  const tCommon = useTranslations('common');

  const form = useForm<MethodFormValues>({
    resolver: zodResolver(methodSchema) as Resolver<MethodFormValues>,
    defaultValues: {
      name: '',
      description: '',
      carrier: '',
      minDeliveryDays: undefined,
      maxDeliveryDays: undefined,
    },
  });

  const handleSubmit = useCallback(
    async (values: MethodFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newMethod')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('methodName')}</FormLabel>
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
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="carrier"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('carrier')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="minDeliveryDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('minDeliveryDays')}</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxDeliveryDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('maxDeliveryDays')}</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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

// ── Rate Dialog ─────────────────────────────────────────────────────────────

function RateDialog({
  open,
  onOpenChange,
  isLoading,
  onSubmit,
  methods,
  zones,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: RateFormValues) => Promise<void>;
  readonly methods: ReadonlyArray<ShippingMethod>;
  readonly zones: ReadonlyArray<ShippingZone>;
}) {
  const t = useTranslations('shippingPage');
  const tCommon = useTranslations('common');

  const form = useForm<RateFormValues>({
    resolver: zodResolver(rateSchema) as Resolver<RateFormValues>,
    defaultValues: {
      shippingMethodId: '',
      shippingZoneId: '',
      price: 0,
      currencyCode: '',
      minOrderAmount: undefined,
      maxOrderAmount: undefined,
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
              name="shippingMethodId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('shippingMethod')}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t('selectMethod')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {methods.map((method) => (
                        <SelectItem key={method.id} value={method.id}>
                          {method.name}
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
              name="shippingZoneId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('shippingZone')}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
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
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('price')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currencyCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('currencyCode')}</FormLabel>
                  <FormControl>
                    <Input maxLength={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="minOrderAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('minOrderAmount')}</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxOrderAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('maxOrderAmount')}</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
