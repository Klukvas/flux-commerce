'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

const EVENT_TYPES = [
  'order.placed',
  'payment.captured',
  'payment.failed',
  'inventory.low_stock',
  'return.requested',
  'return.approved',
  'return.shipped',
  'return.received',
  'return.inspected',
  'return.closed',
] as const;

const webhookSchema = z.object({
  url: z.string().url(),
  eventTypes: z.array(z.string()).min(1),
  description: z.string().max(500).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export type WebhookFormValues = z.infer<typeof webhookSchema>;

interface WebhookFormProps {
  readonly defaultValues?: Partial<WebhookFormValues>;
  readonly onSubmit: (values: WebhookFormValues) => Promise<void>;
  readonly isLoading?: boolean;
  readonly isEdit?: boolean;
}

export function WebhookForm({
  defaultValues,
  onSubmit,
  isLoading = false,
  isEdit = false,
}: WebhookFormProps) {
  const t = useTranslations('webhooksPage');
  const tCommon = useTranslations('common');
  const [popoverOpen, setPopoverOpen] = useState(false);

  const form = useForm<WebhookFormValues>({
    resolver: zodResolver(webhookSchema) as Resolver<WebhookFormValues>,
    defaultValues: {
      url: '',
      eventTypes: [],
      description: '',
      isActive: true,
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('webhookUrl')}</FormLabel>
              <FormControl>
                <Input {...field} placeholder="https://" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="eventTypes"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>{t('eventTypes')}</FormLabel>
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={popoverOpen}
                      className="w-full justify-between font-normal"
                    >
                      {field.value.length > 0
                        ? t('selectedCount', { count: field.value.length })
                        : t('selectEventTypes')}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder={t('searchEventTypes')} />
                    <CommandList>
                      <CommandEmpty>{tCommon('noResults')}</CommandEmpty>
                      <CommandGroup>
                        {EVENT_TYPES.map((eventType) => {
                          const selected = field.value.includes(eventType);
                          return (
                            <CommandItem
                              key={eventType}
                              value={eventType}
                              onSelect={() => {
                                const next = selected
                                  ? field.value.filter((v) => v !== eventType)
                                  : [...field.value, eventType];
                                field.onChange(next);
                              }}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  selected ? 'opacity-100' : 'opacity-0',
                                )}
                              />
                              {eventType}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {field.value.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {field.value.map((eventType) => (
                    <Badge
                      key={eventType}
                      variant="secondary"
                      className="cursor-pointer"
                      onClick={() =>
                        field.onChange(field.value.filter((v) => v !== eventType))
                      }
                    >
                      {eventType} ×
                    </Badge>
                  ))}
                </div>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('description')}</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {isEdit && (
          <FormField
            control={form.control}
            name="isActive"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('isActive')}</FormLabel>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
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
