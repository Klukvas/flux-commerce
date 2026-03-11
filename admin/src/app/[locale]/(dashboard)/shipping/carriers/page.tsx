'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search, Package, MapPin, Calculator, Truck } from 'lucide-react';
import {
  SEARCH_CARRIER_CITIES,
  SEARCH_CARRIER_WAREHOUSES,
  GET_CARRIER_RATES,
  TRACK_SHIPMENT,
  CREATE_SHIPMENT,
} from '@/operations/shipping';
import { handleMutationResult } from '@/lib/utils/result';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

const CARRIER = 'nova-poshta';
const DEBOUNCE_MS = 400;

// ── Interfaces ──────────────────────────────────────────────────────────────

interface CarrierCity {
  readonly ref: string;
  readonly name: string;
  readonly area: string;
}

interface CarrierWarehouse {
  readonly ref: string;
  readonly description: string;
  readonly number: number;
  readonly cityRef: string;
}

interface CarrierRate {
  readonly cost: number;
  readonly estimatedDays: number;
  readonly serviceType: string;
  readonly description: string;
}

interface TrackingResult {
  readonly status: string;
  readonly statusCode: number;
  readonly deliveryDate: string | null;
  readonly receivedBy: string | null;
}

// ── Schemas ─────────────────────────────────────────────────────────────────

const shipmentSchema = z.object({
  recipientName: z.string().min(1),
  recipientPhone: z.string().min(10).max(20),
  cityRecipientRef: z.string().min(1),
  warehouseRecipientRef: z.string().min(1),
  weight: z.coerce.number().positive(),
  cost: z.coerce.number().int().nonnegative(),
  description: z.string().min(1).max(500),
  payerType: z.enum(['Sender', 'Recipient']),
});

type ShipmentFormValues = z.infer<typeof shipmentSchema>;

// ── Main Page ───────────────────────────────────────────────────────────────

export default function CarriersPage() {
  const t = useTranslations('carriers');

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <Tabs defaultValue="cities">
        <TabsList>
          <TabsTrigger value="cities">{t('searchCities')}</TabsTrigger>
          <TabsTrigger value="warehouses">{t('searchWarehouses')}</TabsTrigger>
          <TabsTrigger value="rates">{t('rateCalculator')}</TabsTrigger>
          <TabsTrigger value="tracking">{t('tracking')}</TabsTrigger>
          <TabsTrigger value="shipment">{t('createShipment')}</TabsTrigger>
        </TabsList>

        <TabsContent value="cities">
          <CitySearchTab />
        </TabsContent>
        <TabsContent value="warehouses">
          <WarehouseSearchTab />
        </TabsContent>
        <TabsContent value="rates">
          <RateCalculatorTab />
        </TabsContent>
        <TabsContent value="tracking">
          <TrackingTab />
        </TabsContent>
        <TabsContent value="shipment">
          <CreateShipmentTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── City Search Tab ─────────────────────────────────────────────────────────

function CitySearchTab() {
  const t = useTranslations('carriers');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setDebouncedQuery(query);
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query]);

  const [{ data, fetching }] = useQuery({
    query: SEARCH_CARRIER_CITIES,
    variables: { input: { carrier: CARRIER, query: debouncedQuery } },
    pause: debouncedQuery.length < 2,
  });

  const cities: readonly CarrierCity[] = data?.searchCarrierCities ?? [];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Search className="mt-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('citySearchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-sm"
        />
      </div>

      {fetching && <p className="text-sm text-muted-foreground">{t('searching')}</p>}

      {cities.length > 0 && (
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {cities.map((city) => (
            <Card key={city.ref}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{city.name}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{city.area}</p>
                <Badge variant="outline" className="mt-2">
                  {city.ref}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Warehouse Search Tab ────────────────────────────────────────────────────

function WarehouseSearchTab() {
  const t = useTranslations('carriers');
  const [cityQuery, setCityQuery] = useState('');
  const [debouncedCityQuery, setDebouncedCityQuery] = useState('');
  const [selectedCityRef, setSelectedCityRef] = useState('');
  const [warehouseQuery, setWarehouseQuery] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setDebouncedCityQuery(cityQuery);
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [cityQuery]);

  const [{ data: citiesData }] = useQuery({
    query: SEARCH_CARRIER_CITIES,
    variables: { input: { carrier: CARRIER, query: debouncedCityQuery } },
    pause: debouncedCityQuery.length < 2,
  });

  const cities: readonly CarrierCity[] = citiesData?.searchCarrierCities ?? [];

  const [{ data: whData, fetching: fetchingWh }] = useQuery({
    query: SEARCH_CARRIER_WAREHOUSES,
    variables: {
      input: {
        carrier: CARRIER,
        cityRef: selectedCityRef,
        query: warehouseQuery || undefined,
      },
    },
    pause: !selectedCityRef,
  });

  const warehouses: readonly CarrierWarehouse[] = whData?.searchCarrierWarehouses ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('city')}</label>
          <Input
            placeholder={t('citySearchPlaceholder')}
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
          />
          {cities.length > 0 && !selectedCityRef && (
            <div className="max-h-40 space-y-1 overflow-y-auto rounded border p-2">
              {cities.map((city) => (
                <button
                  key={city.ref}
                  type="button"
                  className="w-full rounded px-2 py-1 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    setSelectedCityRef(city.ref);
                    setCityQuery(city.name);
                  }}
                >
                  {city.name} ({city.area})
                </button>
              ))}
            </div>
          )}
          {selectedCityRef && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedCityRef('');
                setCityQuery('');
              }}
            >
              {t('clearCity')}
            </Button>
          )}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('warehouseFilter')}</label>
          <Input
            placeholder={t('warehouseSearchPlaceholder')}
            value={warehouseQuery}
            onChange={(e) => setWarehouseQuery(e.target.value)}
            disabled={!selectedCityRef}
          />
        </div>
      </div>

      {fetchingWh && <p className="text-sm text-muted-foreground">{t('searching')}</p>}

      {warehouses.length > 0 && (
        <div className="grid gap-2 md:grid-cols-2">
          {warehouses.map((wh) => (
            <Card key={wh.ref}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">#{wh.number}</span>
                  <Badge variant="outline">{wh.ref}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{wh.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Rate Calculator Tab ─────────────────────────────────────────────────────

function RateCalculatorTab() {
  const t = useTranslations('carriers');
  const [citySenderRef, setCitySenderRef] = useState('');
  const [cityRecipientRef, setCityRecipientRef] = useState('');
  const [weight, setWeight] = useState('1');
  const [cost, setCost] = useState('10000');
  const [shouldFetch, setShouldFetch] = useState(false);

  const [{ data, fetching }] = useQuery({
    query: GET_CARRIER_RATES,
    variables: {
      input: {
        carrier: CARRIER,
        citySenderRef,
        cityRecipientRef,
        weight: parseFloat(weight) || 1,
        cost: parseInt(cost, 10) || 0,
      },
    },
    pause: !shouldFetch || !citySenderRef || !cityRecipientRef,
  });

  const rates: readonly CarrierRate[] = data?.getCarrierRates ?? [];

  const handleCalculate = useCallback(() => {
    setShouldFetch(true);
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('senderCityRef')}</label>
          <Input
            placeholder={t('cityRefPlaceholder')}
            value={citySenderRef}
            onChange={(e) => {
              setCitySenderRef(e.target.value);
              setShouldFetch(false);
            }}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('recipientCityRef')}</label>
          <Input
            placeholder={t('cityRefPlaceholder')}
            value={cityRecipientRef}
            onChange={(e) => {
              setCityRecipientRef(e.target.value);
              setShouldFetch(false);
            }}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('weight')}</label>
          <Input
            type="number"
            min={0.1}
            step={0.1}
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value);
              setShouldFetch(false);
            }}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('declaredCost')}</label>
          <Input
            type="number"
            min={0}
            value={cost}
            onChange={(e) => {
              setCost(e.target.value);
              setShouldFetch(false);
            }}
          />
        </div>
      </div>

      <Button onClick={handleCalculate} disabled={!citySenderRef || !cityRecipientRef}>
        <Calculator className="mr-2 h-4 w-4" />
        {t('calculate')}
      </Button>

      {fetching && <p className="text-sm text-muted-foreground">{t('searching')}</p>}

      {rates.length > 0 && (
        <div className="grid gap-2 md:grid-cols-2">
          {rates.map((rate, idx) => (
            <Card key={idx}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{rate.serviceType}</span>
                  <Badge>{(rate.cost / 100).toFixed(2)} UAH</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {rate.estimatedDays} {t('days')} &mdash; {rate.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tracking Tab ────────────────────────────────────────────────────────────

function TrackingTab() {
  const t = useTranslations('carriers');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shouldFetch, setShouldFetch] = useState(false);

  const [{ data, fetching }] = useQuery({
    query: TRACK_SHIPMENT,
    variables: { carrier: CARRIER, trackingNumber },
    pause: !shouldFetch || !trackingNumber,
  });

  const result: TrackingResult | null = data?.trackShipment ?? null;

  const handleTrack = useCallback(() => {
    setShouldFetch(true);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder={t('ttnPlaceholder')}
          value={trackingNumber}
          onChange={(e) => {
            setTrackingNumber(e.target.value);
            setShouldFetch(false);
          }}
          className="max-w-sm"
        />
        <Button onClick={handleTrack} disabled={!trackingNumber}>
          <Search className="mr-2 h-4 w-4" />
          {t('track')}
        </Button>
      </div>

      {fetching && <p className="text-sm text-muted-foreground">{t('searching')}</p>}

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('trackingResult')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{t('statusLabel')}:</span>
              <Badge variant={result.statusCode === 9 ? 'default' : 'secondary'}>
                {result.status}
              </Badge>
            </div>
            {result.deliveryDate && (
              <p className="text-sm">
                <span className="font-medium">{t('deliveryDate')}:</span> {result.deliveryDate}
              </p>
            )}
            {result.receivedBy && (
              <p className="text-sm">
                <span className="font-medium">{t('receivedBy')}:</span> {result.receivedBy}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Create Shipment Tab ─────────────────────────────────────────────────────

function CreateShipmentTab() {
  const t = useTranslations('carriers');
  const tCommon = useTranslations('common');

  const [{ fetching }, executeCreateShipment] = useMutation(CREATE_SHIPMENT);

  const form = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema) as Resolver<ShipmentFormValues>,
    defaultValues: {
      recipientName: '',
      recipientPhone: '',
      cityRecipientRef: '',
      warehouseRecipientRef: '',
      weight: 1,
      cost: 0,
      description: '',
      payerType: 'Sender',
    },
  });

  const handleSubmit = useCallback(
    async (values: ShipmentFormValues) => {
      const result = await executeCreateShipment({
        input: {
          carrier: CARRIER,
          ...values,
        },
      });
      handleMutationResult(result.data?.createShipment, {
        successType: 'CreateShipmentSuccess',
        successMessage: t('shipmentCreated'),
        onSuccess: () => form.reset(),
      });
    },
    [executeCreateShipment, t, form],
  );

  return (
    <div className="max-w-2xl">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="recipientName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('recipientName')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="recipientPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('recipientPhone')}</FormLabel>
                  <FormControl>
                    <Input placeholder="+380..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="cityRecipientRef"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('recipientCityRef')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('cityRefPlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="warehouseRecipientRef"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('warehouseRef')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('warehouseRefPlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <FormField
              control={form.control}
              name="weight"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('weight')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0.1} step={0.1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('declaredCost')}</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="payerType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('payerType')}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Sender">{t('sender')}</SelectItem>
                      <SelectItem value="Recipient">{t('recipient')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tCommon('description')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('cargoDescription')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={fetching}>
            <Truck className="mr-2 h-4 w-4" />
            {fetching ? '...' : t('createShipment')}
          </Button>
        </form>
      </Form>
    </div>
  );
}
