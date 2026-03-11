import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import {
  encodeCompositeCursor,
  decodeCompositeCursor,
} from '../../../common/graphql/cursor-page-info.type.js';
import { collectDescendantSlugs } from '../../../common/utils/category-tree.js';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service.js';
import { ProductCacheService } from './product-cache.service.js';
import type { ProductVariant, Prisma } from '@prisma/client';
import { CatalogError } from './categories.service.js';

export interface CreateVariantInput {
  readonly sku: string;
  readonly name: string;
  readonly optionValueIds?: readonly string[];
  readonly weight?: number;
  readonly dimensions?: {
    readonly length: number;
    readonly width: number;
    readonly height: number;
    readonly unit: 'CM' | 'IN';
  };
  readonly prices: readonly {
    readonly currencyCode: string;
    readonly amount: number;
    readonly priceListId?: string;
  }[];
  readonly attributes?: readonly {
    readonly definitionId: string;
    readonly value: unknown;
  }[];
}

export interface UpdateVariantInput {
  readonly name?: string;
  readonly optionValueIds?: readonly string[];
  readonly weight?: number;
  readonly dimensions?: {
    readonly length: number;
    readonly width: number;
    readonly height: number;
    readonly unit: 'CM' | 'IN';
  };
  readonly prices?: readonly {
    readonly currencyCode: string;
    readonly amount: number;
    readonly priceListId?: string;
  }[];
  readonly attributes?: readonly {
    readonly definitionId: string;
    readonly value: unknown;
  }[];
}

const VARIANT_INCLUDE = {
  prices: true,
  media: { orderBy: { position: 'asc' as const } },
  optionValues: {
    include: { optionValue: true },
  },
  attributeValues: true,
} as const;

const CATALOG_VARIANT_INCLUDE = {
  prices: true,
  media: { orderBy: { position: 'asc' as const } },
  optionValues: { include: { optionValue: true } },
  attributeValues: true,
  product: {
    include: {
      categories: { include: { category: true } },
      collections: { include: { collection: true } },
      media: { orderBy: { position: 'asc' as const } },
    },
  },
} as const;

export interface CatalogVariantFilter {
  readonly categorySlug?: string;
  readonly collectionSlug?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly currency?: string;
  readonly search?: string;
  readonly attributes?: readonly { readonly slug: string; readonly values: readonly string[] }[];
}

export interface CatalogVariantSort {
  readonly field: 'NAME' | 'CREATED_AT';
  readonly direction: 'ASC' | 'DESC';
}

export interface CatalogVariantConnectionResult {
  readonly edges: readonly { readonly node: ProductVariant; readonly cursor: string }[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

function serializeCursorValue(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? '');
}

const VARIANT_DATE_FIELDS = new Set(['createdAt', 'updatedAt']);

function deserializeVariantCursorValue(value: string, field: string): string | Date {
  if (VARIANT_DATE_FIELDS.has(field)) {
    const d = new Date(value);
    if (isNaN(d.getTime())) throw new Error(`Invalid cursor date value: "${value}"`);
    return d;
  }
  return value;
}

@Injectable()
export class VariantsService {
  private readonly logger = new Logger(VariantsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attributeValidation: AttributeValidationService,
    private readonly productCache: ProductCacheService,
  ) {}

  async findByProductId(productId: string): Promise<ProductVariant[]> {
    return this.prisma.productVariant.findMany({
      where: { productId, deletedAt: null },
      orderBy: { position: 'asc' },
      include: VARIANT_INCLUDE,
    });
  }

  async findById(id: string): Promise<ProductVariant | null> {
    return this.prisma.productVariant.findFirst({
      where: { id, deletedAt: null },
      include: VARIANT_INCLUDE,
    });
  }

  async findAllPublic(
    filter?: CatalogVariantFilter,
    sort?: CatalogVariantSort,
    first: number = 20,
    after?: string,
    channelId?: string,
  ): Promise<CatalogVariantConnectionResult> {
    const take = Math.min(Math.max(1, first), 100);
    const where = await this.buildCatalogWhereClause(filter, channelId);
    const orderBy = this.buildCatalogOrderBy(sort);
    const sortMeta = this.getCatalogSortMeta(sort);

    const cursorFilter: Prisma.ProductVariantWhereInput = after
      ? this.buildVariantCursorFilter(after, sortMeta)
      : {};

    const [variants, totalCount] = await Promise.all([
      this.prisma.productVariant.findMany({
        where: { ...where, ...cursorFilter },
        take: take + 1,
        orderBy,
        include: CATALOG_VARIANT_INCLUDE,
      }),
      this.prisma.productVariant.count({ where }),
    ]);

    const hasNextPage = variants.length > take;
    const nodes = hasNextPage ? variants.slice(0, take) : variants;
    const edges = nodes.map((node) => ({
      node,
      cursor: encodeCompositeCursor(
        node.id,
        sortMeta.field,
        serializeCursorValue(node[sortMeta.field as keyof ProductVariant]),
      ),
    }));

    return {
      edges,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: edges.length > 0 ? edges[0].cursor : null,
      endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
    };
  }

  async create(productId: string, input: CreateVariantInput): Promise<ProductVariant> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
    });
    if (!product) {
      throw new CatalogError('Product not found');
    }

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const maxPosition = await tx.productVariant.aggregate({
        _max: { position: true },
        where: { productId },
      });

      const variant = await tx.productVariant.create({
        data: {
          productId,
          sku: input.sku,
          name: input.name,
          weight: input.weight,
          length: input.dimensions?.length,
          width: input.dimensions?.width,
          height: input.dimensions?.height,
          dimensionUnit: input.dimensions?.unit,
          position: (maxPosition._max.position ?? -1) + 1,
        },
      });

      // Create prices
      await tx.variantPrice.createMany({
        data: input.prices.map((p) => ({
          variantId: variant.id,
          currencyCode: p.currencyCode,
          amount: p.amount,
          priceListId: p.priceListId,
        })),
      });

      // Connect option values
      if (input.optionValueIds?.length) {
        await tx.variantOptionValue.createMany({
          data: input.optionValueIds.map((optionValueId) => ({
            variantId: variant.id,
            optionValueId,
          })),
        });
      }

      // Create attribute values
      if (input.attributes?.length) {
        await tx.variantAttributeValue.createMany({
          data: input.attributes.map((attr) => ({
            variantId: variant.id,
            attributeDefinitionId: attr.definitionId,
            value: attr.value as never,
          })),
        });
      }

      return tx.productVariant.findUniqueOrThrow({
        where: { id: variant.id },
        include: VARIANT_INCLUDE,
      });
    });

    await this.productCache.invalidate(product.id, product.slug);
    return result;
  }

  async update(id: string, input: UpdateVariantInput): Promise<ProductVariant | null> {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id, deletedAt: null },
      include: { product: { select: { id: true, slug: true } } },
    });
    if (!existing) return null;

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.productVariant.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.weight !== undefined && { weight: input.weight }),
          ...(input.dimensions && {
            length: input.dimensions.length,
            width: input.dimensions.width,
            height: input.dimensions.height,
            dimensionUnit: input.dimensions.unit,
          }),
        },
      });

      // Replace prices if provided
      if (input.prices) {
        await tx.variantPrice.deleteMany({ where: { variantId: id } });
        await tx.variantPrice.createMany({
          data: input.prices.map((p) => ({
            variantId: id,
            currencyCode: p.currencyCode,
            amount: p.amount,
            priceListId: p.priceListId,
          })),
        });
      }

      // Replace option values if provided
      if (input.optionValueIds) {
        await tx.variantOptionValue.deleteMany({ where: { variantId: id } });
        if (input.optionValueIds.length > 0) {
          await tx.variantOptionValue.createMany({
            data: input.optionValueIds.map((optionValueId) => ({
              variantId: id,
              optionValueId,
            })),
          });
        }
      }

      // Replace attribute values if provided
      if (input.attributes) {
        await tx.variantAttributeValue.deleteMany({ where: { variantId: id } });
        if (input.attributes.length > 0) {
          await tx.variantAttributeValue.createMany({
            data: input.attributes.map((attr) => ({
              variantId: id,
              attributeDefinitionId: attr.definitionId,
              value: attr.value as never,
            })),
          });
        }
      }

      return tx.productVariant.findUniqueOrThrow({
        where: { id },
        include: VARIANT_INCLUDE,
      });
    });

    await this.productCache.invalidate(existing.product.id, existing.product.slug);
    return result;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id, deletedAt: null },
      include: { product: { select: { id: true, slug: true } } },
    });
    if (!existing) return false;

    await this.prisma.productVariant.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.productCache.invalidate(existing.product.id, existing.product.slug);
    this.logger.log(`Deleted variant: ${existing.sku}`);
    return true;
  }

  private getCatalogSortMeta(sort?: CatalogVariantSort): {
    field: string;
    direction: 'asc' | 'desc';
  } {
    if (!sort) return { field: 'createdAt', direction: 'desc' };
    const direction = sort.direction === 'ASC' ? ('asc' as const) : ('desc' as const);
    switch (sort.field) {
      case 'NAME':
        return { field: 'name', direction };
      case 'CREATED_AT':
      default:
        return { field: 'createdAt', direction };
    }
  }

  private buildCatalogOrderBy(
    sort?: CatalogVariantSort,
  ): Prisma.ProductVariantOrderByWithRelationInput[] {
    if (!sort) return [{ createdAt: 'desc' }, { id: 'asc' }];
    const direction = sort.direction === 'ASC' ? 'asc' : 'desc';
    switch (sort.field) {
      case 'NAME':
        return [{ name: direction }, { id: 'asc' }];
      case 'CREATED_AT':
      default:
        return [{ createdAt: direction }, { id: 'asc' }];
    }
  }

  private buildVariantCursorFilter(
    cursor: string,
    sortMeta: { field: string; direction: 'asc' | 'desc' },
  ): Prisma.ProductVariantWhereInput {
    const decoded = decodeCompositeCursor(cursor);
    const primaryComparator = sortMeta.direction === 'asc' ? 'gt' : 'lt';

    if (sortMeta.field === 'id' || decoded.sortField === 'id') {
      return { id: { gt: decoded.id } };
    }

    const sortValue = deserializeVariantCursorValue(decoded.sortValue, sortMeta.field);
    return {
      OR: [
        { [sortMeta.field]: { [primaryComparator]: sortValue } },
        { [sortMeta.field]: sortValue, id: { gt: decoded.id } },
      ],
    };
  }

  private async collectCategorySlugs(slug: string): Promise<string[]> {
    const allCategories = await this.prisma.category.findMany({
      where: { deletedAt: null },
      select: { id: true, slug: true, parentId: true },
    });
    return collectDescendantSlugs(allCategories, slug);
  }

  private async buildCatalogWhereClause(
    filter?: CatalogVariantFilter,
    channelId?: string,
  ): Promise<Prisma.ProductVariantWhereInput> {
    const baseProductFilter: Prisma.ProductWhereInput = {
      deletedAt: null,
      status: 'ACTIVE',
      ...(channelId ? { salesChannels: { some: { salesChannelId: channelId } } } : {}),
    };

    if (!filter) {
      return { deletedAt: null, product: baseProductFilter };
    }

    // Category filter
    let categoryProductFilter: Prisma.ProductWhereInput = {};
    if (filter.categorySlug) {
      const slugs = await this.collectCategorySlugs(filter.categorySlug);
      categoryProductFilter = {
        categories: {
          some: { category: { slug: { in: slugs }, deletedAt: null } },
        },
      };
    }

    // Collection filter
    const collectionProductFilter: Prisma.ProductWhereInput = filter.collectionSlug
      ? {
          collections: {
            some: { collection: { slug: filter.collectionSlug, deletedAt: null } },
          },
        }
      : {};

    // Search filter — searches product name + variant name + sku
    const searchFilter: Prisma.ProductVariantWhereInput = filter.search
      ? {
          OR: [
            { name: { contains: filter.search, mode: 'insensitive' } },
            { sku: { contains: filter.search, mode: 'insensitive' } },
            { product: { name: { contains: filter.search, mode: 'insensitive' } } },
          ],
        }
      : {};

    // Price filter (on variant prices directly)
    const priceFilter: Prisma.ProductVariantWhereInput =
      filter.minPrice !== undefined || filter.maxPrice !== undefined
        ? {
            prices: {
              some: {
                ...(filter.currency ? { currencyCode: filter.currency } : {}),
                amount: {
                  ...(filter.minPrice !== undefined ? { gte: filter.minPrice } : {}),
                  ...(filter.maxPrice !== undefined ? { lte: filter.maxPrice } : {}),
                },
              },
            },
          }
        : {};

    // Attribute filter (on variant attribute values)
    const attributeFilter: Prisma.ProductVariantWhereInput = filter.attributes?.length
      ? {
          AND: filter.attributes.map((attr) => ({
            attributeValues: {
              some: {
                attributeDefinition: { slug: attr.slug },
                OR: attr.values.map((v) => ({ value: { equals: v } })),
              },
            },
          })),
        }
      : {};

    return {
      deletedAt: null,
      product: {
        ...baseProductFilter,
        ...categoryProductFilter,
        ...collectionProductFilter,
      },
      ...searchFilter,
      ...priceFilter,
      ...attributeFilter,
    };
  }

  private async validateAttributes(
    attributes: readonly { readonly definitionId: string; readonly value: unknown }[],
  ): Promise<void> {
    const ids = attributes.map((a) => a.definitionId);
    const definitions = await this.prisma.attributeDefinition.findMany({
      where: { id: { in: [...ids] } },
      include: { options: true },
    });
    const defMap = new Map(definitions.map((d) => [d.id, d]));

    for (const attr of attributes) {
      const definition = defMap.get(attr.definitionId);
      if (!definition) {
        throw new CatalogError(`Attribute definition ${attr.definitionId} not found`);
      }

      const result = this.attributeValidation.validate(definition, attr.value);
      if (!result.valid) {
        throw new CatalogError(`Invalid value for attribute "${definition.name}": ${result.error}`);
      }
    }
  }
}
