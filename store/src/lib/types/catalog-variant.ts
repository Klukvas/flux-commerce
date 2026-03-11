/** Variant-centric catalog card data shape, returned by the catalogVariants query. */
export interface CatalogVariant {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly prices: ReadonlyArray<{
    readonly id?: string;
    readonly amount: number;
    readonly compareAtAmount: number | null;
    readonly currencyCode: string;
  }>;
  readonly media: ReadonlyArray<{
    readonly id?: string;
    readonly url: string;
    readonly altText: string | null;
    readonly position: number;
  }>;
  readonly attributeValues: ReadonlyArray<{
    readonly id: string;
    readonly attributeDefinitionId: string;
    readonly value: unknown;
  }>;
  readonly product?: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly categories: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly slug: string;
    }>;
    readonly media: ReadonlyArray<{
      readonly url: string;
      readonly altText: string | null;
      readonly position: number;
    }>;
  };
}
