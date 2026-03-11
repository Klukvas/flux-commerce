'use client';

import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { useQuery, useMutation } from 'urql';
import { z } from 'zod/v4';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MapPin, Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  MY_ADDRESSES_QUERY,
  ADD_ADDRESS_MUTATION,
  UPDATE_ADDRESS_MUTATION,
  DELETE_ADDRESS_MUTATION,
} from '@/operations/auth';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { EmptyState } from '@/components/shared/empty-state';

interface Address {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  countryCode: string;
  isDefault: boolean;
}

const addressSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().optional(),
  addressLine1: z.string().min(1, 'Address is required'),
  addressLine2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().optional(),
  postalCode: z.string().min(1, 'Postal code is required'),
  countryCode: z.string().min(2, 'Country code is required').max(2, 'Use 2-letter country code'),
  isDefault: z.boolean().optional(),
});

type AddressFormValues = z.infer<typeof addressSchema>;

function AddressCard({
  address,
  onEdit,
  onDelete,
  t,
}: {
  address: Address;
  onEdit: (address: Address) => void;
  onDelete: (id: string) => void;
  t: ReturnType<typeof useTranslations<'account'>>;
}) {
  return (
    <Card>
      <CardContent className="relative pt-6">
        {address.isDefault && (
          <Badge className="absolute right-4 top-4" variant="secondary">
            {t('defaultAddress')}
          </Badge>
        )}
        <div className="space-y-1 pr-16 text-sm">
          <p className="font-medium">
            {address.firstName} {address.lastName}
          </p>
          <p>{address.addressLine1}</p>
          {address.addressLine2 && <p>{address.addressLine2}</p>}
          <p>
            {address.city}
            {address.state ? `, ${address.state}` : ''} {address.postalCode}
          </p>
          <p>{address.countryCode}</p>
          {address.phone && (
            <p className="text-muted-foreground">{address.phone}</p>
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onEdit(address)}>
            <Pencil className="mr-1 h-3 w-3" />
            {t('editAddress')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete(address.id)}
          >
            <Trash2 className="mr-1 h-3 w-3" />
            {t('deleteAddress')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AddressesPage() {
  const t = useTranslations('account');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  const [result, reexecuteQuery] = useQuery({ query: MY_ADDRESSES_QUERY });
  const [, executeAdd] = useMutation(ADD_ADDRESS_MUTATION);
  const [, executeUpdate] = useMutation(UPDATE_ADDRESS_MUTATION);
  const [deleteResult, executeDelete] = useMutation(DELETE_ADDRESS_MUTATION);

  const addresses: Address[] = result.data?.myAddresses ?? [];

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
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
      isDefault: false,
    },
  });

  const openAdd = useCallback(() => {
    setEditingAddress(null);
    form.reset({
      firstName: '',
      lastName: '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      countryCode: '',
      isDefault: false,
    });
    setDialogOpen(true);
  }, [form]);

  const openEdit = useCallback(
    (address: Address) => {
      setEditingAddress(address);
      form.reset({
        firstName: address.firstName,
        lastName: address.lastName,
        phone: address.phone ?? '',
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 ?? '',
        city: address.city,
        state: address.state ?? '',
        postalCode: address.postalCode,
        countryCode: address.countryCode,
        isDefault: address.isDefault,
      });
      setDialogOpen(true);
    },
    [form],
  );

  async function onSubmit(values: AddressFormValues) {
    const input = {
      firstName: values.firstName,
      lastName: values.lastName,
      phone: values.phone || null,
      addressLine1: values.addressLine1,
      addressLine2: values.addressLine2 || null,
      city: values.city,
      state: values.state || null,
      postalCode: values.postalCode,
      countryCode: values.countryCode,
      isDefault: values.isDefault ?? false,
    };

    if (editingAddress) {
      const res = await executeUpdate({ id: editingAddress.id, input });
      const data = res.data?.updateAddress;

      if (data?.__typename === 'CustomerAddress') {
        toast.success('Address updated');
        setDialogOpen(false);
        reexecuteQuery({ requestPolicy: 'network-only' });
      } else {
        toast.error(data?.message ?? 'Failed to update address');
      }
    } else {
      const res = await executeAdd({ input });
      const data = res.data?.addAddress;

      if (data?.__typename === 'CustomerAddress') {
        toast.success('Address added');
        setDialogOpen(false);
        reexecuteQuery({ requestPolicy: 'network-only' });
      } else {
        toast.error(data?.message ?? 'Failed to add address');
      }
    }
  }

  async function handleDelete(id: string) {
    const res = await executeDelete({ id });
    const data = res.data?.deleteAddress;

    if (data?.__typename === 'DeleteSuccess') {
      toast.success('Address deleted');
      reexecuteQuery({ requestPolicy: 'network-only' });
    } else {
      toast.error(data?.message ?? 'Failed to delete address');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('addresses')}</h1>
        <Button size="sm" onClick={openAdd}>
          <Plus className="mr-1 h-4 w-4" />
          {t('addAddress')}
        </Button>
      </div>

      {result.fetching ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={t('noAddresses')}
          description="Add your first address to get started."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              onEdit={openEdit}
              onDelete={handleDelete}
              t={t}
            />
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAddress ? t('editAddress') : t('addAddress')}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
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
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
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
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input type="tel" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input {...field} />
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
                    <FormLabel>Apt, Suite, etc.</FormLabel>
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
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input {...field} />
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
                      <FormLabel>State / Region</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="postalCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Postal Code</FormLabel>
                      <FormControl>
                        <Input {...field} />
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
                      <FormLabel>Country Code</FormLabel>
                      <FormControl>
                        <Input placeholder="US" maxLength={2} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {editingAddress ? 'Save Changes' : t('addAddress')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
