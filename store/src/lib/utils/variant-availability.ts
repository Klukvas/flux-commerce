export interface VariantInfo {
  id: string;
  sku: string;
  stockStatus: string;
  options: Array<{ definitionName: string; valueName: string }>;
}

export function isVariantAvailable(variant: VariantInfo): boolean {
  return variant.stockStatus === 'IN_STOCK' || variant.stockStatus === 'LOW_STOCK';
}

export function getAvailableOptionValues(
  variants: VariantInfo[],
  selectedOptions: Record<string, string>,
  optionName: string,
): Set<string> {
  const available = new Set<string>();

  for (const variant of variants) {
    if (!isVariantAvailable(variant)) continue;

    const matchesSelected = Object.entries(selectedOptions).every(
      ([name, value]) => {
        if (name === optionName) return true;
        return variant.options.some(
          (o) => o.definitionName === name && o.valueName === value,
        );
      },
    );

    if (matchesSelected) {
      const opt = variant.options.find((o) => o.definitionName === optionName);
      if (opt) available.add(opt.valueName);
    }
  }

  return available;
}

export function findMatchingVariant(
  variants: VariantInfo[],
  selectedOptions: Record<string, string>,
): VariantInfo | undefined {
  return variants.find((variant) =>
    Object.entries(selectedOptions).every(([name, value]) =>
      variant.options.some(
        (o) => o.definitionName === name && o.valueName === value,
      ),
    ),
  );
}
