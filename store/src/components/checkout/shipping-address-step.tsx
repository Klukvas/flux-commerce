'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from 'urql';
import { toast } from 'sonner';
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
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  SET_SHIPPING_ADDRESS_MUTATION,
  SEARCH_CARRIER_CITIES_QUERY,
  SEARCH_CARRIER_WAREHOUSES_QUERY,
} from '@/operations/checkout';

const COUNTRIES = [
  { code: 'UA', name: 'Ukraine' },
  { code: 'US', name: 'United States' },
  { code: 'DE', name: 'Germany' },
  { code: 'PL', name: 'Poland' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'FR', name: 'France' },
  { code: 'CZ', name: 'Czech Republic' },
  { code: 'IT', name: 'Italy' },
  { code: 'ES', name: 'Spain' },
] as const;

const shippingSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().min(7, 'Phone must be at least 7 characters').max(20, 'Phone is too long'),
  addressLine1: z.string().min(1, 'Address is required'),
  addressLine2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().optional(),
  postalCode: z.string().min(1, 'Postal code is required'),
  countryCode: z.string().min(1, 'Country is required'),
});

type ShippingFormValues = z.infer<typeof shippingSchema>;

interface CarrierCity {
  readonly ref: string;
  readonly name: string;
  readonly area: string;
  readonly region: string;
}

interface CarrierWarehouse {
  readonly ref: string;
  readonly description: string;
  readonly shortAddress: string;
  readonly number: string;
  readonly cityRef: string;
}

interface ShippingAddressStepProps {
  readonly checkoutId: string;
  readonly defaultValues?: Partial<ShippingFormValues>;
  readonly onComplete: () => void;
}

function NovaPoshtaPicker({
  onCitySelect,
  onWarehouseSelect,
}: {
  readonly onCitySelect: (city: CarrierCity) => void;
  readonly onWarehouseSelect: (warehouse: CarrierWarehouse) => void;
}) {
  const t = useTranslations('checkout');
  const tCommon = useTranslations('common');
  const [cityQuery, setCityQuery] = useState('');
  const [selectedCityRef, setSelectedCityRef] = useState<string | null>(null);
  const [debouncedCityQuery, setDebouncedCityQuery] = useState('');

  // Debounce city search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCityQuery(cityQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [cityQuery]);

  const [citiesResult] = useQuery({
    query: SEARCH_CARRIER_CITIES_QUERY,
    variables: { carrier: 'nova_poshta', query: debouncedCityQuery },
    pause: debouncedCityQuery.length < 2,
  });

  const [warehousesResult] = useQuery({
    query: SEARCH_CARRIER_WAREHOUSES_QUERY,
    variables: { carrier: 'nova_poshta', cityRef: selectedCityRef! },
    pause: !selectedCityRef,
  });

  const cities: readonly CarrierCity[] = citiesResult.data?.searchCarrierCities ?? [];
  const warehouses: readonly CarrierWarehouse[] =
    warehousesResult.data?.searchCarrierWarehouses ?? [];

  const handleCityChange = useCallback(
    (ref: string) => {
      const city = cities.find((c) => c.ref === ref);
      if (city) {
        setSelectedCityRef(ref);
        onCitySelect(city);
      }
    },
    [cities, onCitySelect],
  );

  const handleWarehouseChange = useCallback(
    (ref: string) => {
      const warehouse = warehouses.find((w) => w.ref === ref);
      if (warehouse) {
        onWarehouseSelect(warehouse);
      }
    },
    [warehouses, onWarehouseSelect],
  );

  return (
    <div className="space-y-4 rounded-md border bg-muted/30 p-4">
      <h4 className="text-sm font-semibold">{t('novaPoshta')}</h4>

      {/* City search */}
      <div className="space-y-2">
        <Input
          placeholder={t('selectCity')}
          value={cityQuery}
          onChange={(e) => setCityQuery(e.target.value)}
        />
        {cities.length > 0 && (
          <Select onValueChange={handleCityChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t('selectCity')} />
            </SelectTrigger>
            <SelectContent>
              {cities.map((city) => (
                <SelectItem key={city.ref} value={city.ref}>
                  {city.name} ({city.area})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Warehouse picker */}
      {selectedCityRef && (
        <div className="space-y-2">
          {warehousesResult.fetching ? (
            <p className="text-sm text-muted-foreground">{tCommon('loadingWarehouses')}</p>
          ) : warehouses.length > 0 ? (
            <Select onValueChange={handleWarehouseChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('selectWarehouse')} />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((warehouse) => (
                  <SelectItem key={warehouse.ref} value={warehouse.ref}>
                    #{warehouse.number} - {warehouse.shortAddress}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-muted-foreground">{tCommon('noWarehouses')}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function ShippingAddressStep({
  checkoutId,
  defaultValues,
  onComplete,
}: ShippingAddressStepProps) {
  const t = useTranslations('checkout');
  const [, executeSetAddress] = useMutation(SET_SHIPPING_ADDRESS_MUTATION);

  const form = useForm<ShippingFormValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      countryCode: '',
      ...defaultValues,
    },
  });

  const watchedCountry = form.watch('countryCode');
  const isUkraine = watchedCountry === 'UA';

  const handleNovaPoshtaCity = useCallback(
    (city: CarrierCity) => {
      form.setValue('city', city.name, { shouldValidate: true });
      form.setValue('state', city.region, { shouldValidate: true });
    },
    [form],
  );

  const handleNovaPoshtaWarehouse = useCallback(
    (warehouse: CarrierWarehouse) => {
      form.setValue('addressLine1', warehouse.description, { shouldValidate: true });
    },
    [form],
  );

  const onSubmit = async (values: ShippingFormValues) => {
    const result = await executeSetAddress({
      checkoutId,
      ...values,
    });

    const data = result.data?.setShippingAddress;
    if (data?.__typename === 'Checkout') {
      onComplete();
    } else {
      toast.error(data?.message ?? 'Failed to set shipping address');
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('firstName')}</FormLabel>
                <FormControl>
                  <Input autoComplete="given-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('lastName')}</FormLabel>
                <FormControl>
                  <Input autoComplete="family-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('phone')}</FormLabel>
              <FormControl>
                <Input type="tel" autoComplete="tel" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="countryCode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('country')}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('country')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {COUNTRIES.map((country) => (
                    <SelectItem key={country.code} value={country.code}>
                      {country.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Nova Poshta picker for Ukraine */}
        {isUkraine && (
          <NovaPoshtaPicker
            onCitySelect={handleNovaPoshtaCity}
            onWarehouseSelect={handleNovaPoshtaWarehouse}
          />
        )}

        <FormField
          control={form.control}
          name="addressLine1"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('address')}</FormLabel>
              <FormControl>
                <Input autoComplete="address-line1" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="addressLine2"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('addressLine2')}</FormLabel>
              <FormControl>
                <Input autoComplete="address-line2" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="city"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('city')}</FormLabel>
                <FormControl>
                  <Input autoComplete="address-level2" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="state"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('state')}</FormLabel>
                <FormControl>
                  <Input autoComplete="address-level1" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="postalCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('postalCode')}</FormLabel>
                <FormControl>
                  <Input autoComplete="postal-code" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t('next')}
        </Button>
      </form>
    </Form>
  );
}
