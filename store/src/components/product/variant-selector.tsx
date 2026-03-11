'use client';

import { useTranslations } from 'next-intl';
import { getAvailableOptionValues, type VariantInfo } from '@/lib/utils/variant-availability';
import { cn } from '@/lib/utils';

interface AttributeDefinition {
  id: string;
  name: string;
  values: Array<{ id: string; value: string }>;
}

interface VariantSelectorProps {
  definitions: AttributeDefinition[];
  variants: VariantInfo[];
  selectedOptions: Record<string, string>;
  onOptionChange: (optionName: string, value: string) => void;
}

const COLOR_MAP: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
  orange: '#f97316',
  purple: '#a855f7',
  pink: '#ec4899',
  gray: '#6b7280',
  grey: '#6b7280',
  brown: '#92400e',
  navy: '#1e3a5f',
  beige: '#f5f5dc',
  ivory: '#fffff0',
  gold: '#d4a017',
  silver: '#c0c0c0',
};

function isColorOption(optionName: string): boolean {
  return optionName.toLowerCase().includes('color') || optionName.toLowerCase().includes('colour');
}

function getColorHex(value: string): string | null {
  const normalized = value.toLowerCase().trim();
  return COLOR_MAP[normalized] ?? null;
}

export function VariantSelector({
  definitions,
  variants,
  selectedOptions,
  onOptionChange,
}: VariantSelectorProps) {
  const t = useTranslations('product');

  return (
    <div className="flex flex-col gap-5">
      {definitions.map((definition) => {
        const availableValues = getAvailableOptionValues(
          variants,
          selectedOptions,
          definition.name,
        );
        const isColor = isColorOption(definition.name);

        return (
          <div key={definition.id}>
            <label className="mb-2 block text-sm font-medium">
              {t('selectVariant', { option: definition.name })}
              {selectedOptions[definition.name] && (
                <span className="ml-2 font-normal text-muted-foreground">
                  {selectedOptions[definition.name]}
                </span>
              )}
            </label>

            <div className="flex flex-wrap gap-2">
              {definition.values.map((optionValue) => {
                const isAvailable = availableValues.has(optionValue.value);
                const isSelected = selectedOptions[definition.name] === optionValue.value;

                if (isColor) {
                  const hex = getColorHex(optionValue.value);
                  return (
                    <button
                      key={optionValue.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => onOptionChange(definition.name, optionValue.value)}
                      className={cn(
                        'relative h-9 w-9 rounded-full border-2 transition-all',
                        isSelected
                          ? 'border-primary ring-2 ring-primary/30'
                          : 'border-border hover:border-muted-foreground',
                        !isAvailable && 'cursor-not-allowed opacity-30',
                      )}
                      aria-label={optionValue.value}
                      title={optionValue.value}
                    >
                      <span
                        className="absolute inset-1 rounded-full"
                        style={{
                          backgroundColor: hex ?? '#d4d4d8',
                        }}
                      />
                      {hex === '#ffffff' && (
                        <span className="absolute inset-1 rounded-full border border-gray-200" />
                      )}
                      {!isAvailable && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="h-px w-8 rotate-45 bg-muted-foreground" />
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={optionValue.id}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => onOptionChange(definition.name, optionValue.value)}
                    className={cn(
                      'rounded-md border px-4 py-2 text-sm font-medium transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background hover:border-muted-foreground',
                      !isAvailable &&
                        'cursor-not-allowed border-border/50 text-muted-foreground/40 line-through',
                    )}
                  >
                    {optionValue.value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
