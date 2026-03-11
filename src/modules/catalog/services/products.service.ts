import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { slugify } from '../../../common/utils/slugify.js';
import {
  encodeCompositeCursor,
  decodeCompositeCursor,
} from '../../../common/graphql/cursor-page-info.type.js';
import { collectDescendantSlugs } from '../../../common/utils/category-tree.js';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service.js';
import { ProductCacheService } from './product-cache.service.js';
import { CatalogError } from './categories.service.js';
import type { Product, Prisma } from '@prisma/client';

export interface CreateProductInput {
  readonly name: string;
  readonly slug?: string;
  readonly description?: string;
  readonly shortDescription?: string;
  readonly status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  readonly categoryIds?: readonly string[];
  readonly collectionIds?: readonly string[];
  readonly metadata?: unknown;
  readonly metaTitle?: string;
  readonly metaDescription?: string;
  readonly ogImageUrl?: string;
  readonly attributes?: readonly {
    readonly definitionId: string;
    readonly value: unknown;
    readonly isRequired?: boolean;
  }[];
}

export interface UpdateProductInput {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string;
  readonly shortDescription?: string;
  readonly metadata?: unknown;
  readonly metaTitle?: string;
  readonly metaDescription?: string;
  readonly ogImageUrl?: string;
  readonly categoryIds?: readonly string[];
  readonly collectionIds?: readonly string[];
  readonly attributes?: readonly {
    readonly definitionId: string;
    readonly value: unknown;
    readonly isRequired?: boolean;
  }[];
}

export interface ProductFilter {
  readonly ids?: readonly string[];
  readonly categorySlug?: string;
  readonly collectionSlug?: string;
  readonly status?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly currency?: string;
  readonly attributes?: readonly { readonly slug: string; readonly values: readonly string[] }[];
  readonly search?: string;
}

export interface ProductSort {
  readonly field: 'NAME' | 'PRICE' | 'CREATED_AT' | 'POSITION';
  readonly direction: 'ASC' | 'DESC';
}

export interface ProductConnectionResult {
  readonly edges: readonly { readonly node: Product; readonly cursor: string }[];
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

const DATE_FIELDS = new Set(['createdAt', 'updatedAt']);

function deserializeCursorValue(value: string, field: string): string | Date {
  if (DATE_FIELDS.has(field)) {
    const d = new Date(value);
    if (isNaN(d.getTime())) throw new Error(`Invalid cursor date value: "${value}"`);
    return d;
  }
  return value;
}

const PRODUCT_INCLUDE = {
  variants: {
    where: { deletedAt: null },
    orderBy: { position: 'asc' as const },
    include: {
      prices: true,
      media: { orderBy: { position: 'asc' as const } },
      optionValues: { include: { optionValue: true } },
      attributeValues: true,
    },
  },
  categories: { include: { category: true } },
  collections: { include: { collection: true } },
  media: { orderBy: { position: 'asc' as const } },
  optionDefinitions: {
    include: { values: true },
  },
  attributeValues: true,
} as const;

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly attributeValidation: AttributeValidationService,
    private readonly productCache: ProductCacheService,
  ) {}

  async findAll(
    filter?: ProductFilter,
    sort?: ProductSort,
    first: number = 20,
    after?: string,
    channelId?: string,
  ): Promise<ProductConnectionResult> {
    const take = Math.min(Math.max(1, first), 100);
    const where = await this.buildWhereClause(filter, channelId);

    // Cursor-based pagination uses composite (sortField, id) keyset.
    // We always append id as secondary sort for stable ordering.
    const orderBy = this.buildOrderBy(sort);
    const sortMeta = this.getSortMeta(sort);

    const cursorFilter: Prisma.ProductWhereInput = after
      ? this.buildCursorFilter(after, sortMeta)
      : {};

    const [products, totalCount] = await Promise.all([
      this.prisma.product.findMany({
        where: { ...where, ...cursorFilter },
        take: take + 1,
        orderBy,
        include: PRODUCT_INCLUDE,
      }),
      this.prisma.product.count({ where }),
    ]);

    const hasNextPage = products.length > take;
    const nodes = hasNextPage ? products.slice(0, take) : products;
    const edges = nodes.map((node) => ({
      node,
      cursor: encodeCompositeCursor(
        node.id,
        sortMeta.field,
        serializeCursorValue(node[sortMeta.field as keyof Product]),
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

  async findBySlug(slug: string, channelId?: string): Promise<Product | null> {
    const cacheKey = channelId ? `${channelId}:${slug}` : slug;
    const cached = await this.productCache.getBySlug(cacheKey);
    if (cached) return cached as Product;

    const channelFilter: Prisma.ProductWhereInput = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'ACTIVE', deletedAt: null, ...channelFilter },
      include: PRODUCT_INCLUDE,
    });

    if (product) {
      await this.productCache.set(product.id, cacheKey, product);
    }

    return product;
  }

  async findById(id: string, channelId?: string): Promise<Product | null> {
    const cacheKey = channelId ? `${channelId}:${id}` : id;
    const cached = await this.productCache.getById(cacheKey);
    if (cached) return cached as Product;

    const channelFilter: Prisma.ProductWhereInput = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null, ...channelFilter },
      include: PRODUCT_INCLUDE,
    });

    if (product) {
      await this.productCache.set(cacheKey, product.slug, product);
    }

    return product;
  }

  async create(input: CreateProductInput, channelId?: string): Promise<Product> {
    const slug = input.slug ?? slugify(input.name);

    if (input.status === 'ACTIVE') {
      throw new CatalogError('Products must be created as DRAFT. Use publishProduct to activate.');
    }

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          slug,
          name: input.name,
          description: input.description,
          shortDescription: input.shortDescription,
          status: 'DRAFT',
          metadata: input.metadata as never,
          metaTitle: input.metaTitle,
          metaDescription: input.metaDescription,
          ogImageUrl: input.ogImageUrl,
        },
      });

      // Auto-assign to seller's channel
      if (channelId) {
        await tx.productSalesChannel.create({
          data: { productId: product.id, salesChannelId: channelId },
        });
      }

      // Connect categories
      if (input.categoryIds?.length) {
        await tx.productCategory.createMany({
          data: input.categoryIds.map((categoryId) => ({
            productId: product.id,
            categoryId,
          })),
        });
      }

      // Connect collections
      if (input.collectionIds?.length) {
        await tx.productCollection.createMany({
          data: input.collectionIds.map((collectionId) => ({
            productId: product.id,
            collectionId,
          })),
        });
      }

      // Create attribute values
      if (input.attributes?.length) {
        await tx.productAttributeValue.createMany({
          data: input.attributes.map((attr) => ({
            productId: product.id,
            attributeDefinitionId: attr.definitionId,
            value: attr.value as never,
            isRequired: attr.isRequired ?? false,
          })),
        });
      }

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: PRODUCT_INCLUDE,
      });
    });
  }

  async update(id: string, input: UpdateProductInput, channelId?: string): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (channelId) {
      await this.assertProductInChannel(id, channelId);
    }

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    const product = await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.slug !== undefined && { slug: input.slug }),
          ...(input.description !== undefined && { description: input.description }),
          ...(input.shortDescription !== undefined && { shortDescription: input.shortDescription }),
          ...(input.metadata !== undefined && { metadata: input.metadata as never }),
          ...(input.metaTitle !== undefined && { metaTitle: input.metaTitle }),
          ...(input.metaDescription !== undefined && { metaDescription: input.metaDescription }),
          ...(input.ogImageUrl !== undefined && { ogImageUrl: input.ogImageUrl }),
        },
      });

      // Replace category connections if provided
      if (input.categoryIds !== undefined) {
        await tx.productCategory.deleteMany({ where: { productId: id } });
        if (input.categoryIds.length > 0) {
          await tx.productCategory.createMany({
            data: input.categoryIds.map((categoryId) => ({
              productId: id,
              categoryId,
            })),
          });
        }
      }

      // Replace collection connections if provided
      if (input.collectionIds !== undefined) {
        await tx.productCollection.deleteMany({ where: { productId: id } });
        if (input.collectionIds.length > 0) {
          await tx.productCollection.createMany({
            data: input.collectionIds.map((collectionId) => ({
              productId: id,
              collectionId,
            })),
          });
        }
      }

      // Replace attribute values if provided
      if (input.attributes !== undefined) {
        await tx.productAttributeValue.deleteMany({ where: { productId: id } });
        if (input.attributes.length > 0) {
          await tx.productAttributeValue.createMany({
            data: input.attributes.map((attr) => ({
              productId: id,
              attributeDefinitionId: attr.definitionId,
              value: attr.value as never,
              isRequired: attr.isRequired ?? false,
            })),
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: PRODUCT_INCLUDE,
      });
    });

    await this.productCache.invalidate(product.id, product.slug, channelId);
    return product;
  }

  async publish(id: string, channelId?: string): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (channelId) {
      await this.assertProductInChannel(id, channelId);
    }

    if (existing.status !== 'DRAFT') {
      throw new CatalogError('Only DRAFT products can be published');
    }

    const product = await this.prisma.$transaction(async (tx) => {
      // Validate the product has at least one variant with a price
      const variantsWithPrice = await tx.productVariant.count({
        where: { productId: id, deletedAt: null, prices: { some: {} } },
      });
      if (variantsWithPrice === 0) {
        const totalVariants = await tx.productVariant.count({
          where: { productId: id, deletedAt: null },
        });
        throw new CatalogError(
          totalVariants === 0
            ? 'Product must have at least one variant (SKU) before publishing'
            : 'At least one variant must have a price before publishing',
        );
      }

      return tx.product.update({
        where: { id },
        data: { status: 'ACTIVE' },
        include: PRODUCT_INCLUDE,
      });
    });

    await this.productCache.invalidate(product.id, product.slug, channelId);
    this.events.emit('product.published', { productId: id, slug: product.slug });
    this.logger.log(`Published product: ${product.name}`);
    return product;
  }

  async archive(id: string, channelId?: string): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (channelId) {
      await this.assertProductInChannel(id, channelId);
    }

    if (existing.status !== 'ACTIVE') {
      throw new CatalogError('Only ACTIVE products can be archived');
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: PRODUCT_INCLUDE,
    });

    await this.productCache.invalidate(product.id, product.slug, channelId);
    this.events.emit('product.archived', { productId: id, slug: product.slug });
    this.logger.log(`Archived product: ${product.name}`);
    return product;
  }

  async delete(id: string, channelId?: string): Promise<boolean> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    if (channelId) {
      await this.assertProductInChannel(id, channelId);
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.productVariant.updateMany({
        where: { productId: id, deletedAt: null },
        data: { deletedAt: now },
      }),
      this.prisma.product.update({
        where: { id },
        data: { deletedAt: now },
      }),
    ]);

    await this.productCache.invalidate(existing.id, existing.slug);
    this.events.emit('product.deleted', { productId: id, slug: existing.slug });
    this.events.emit('product.media-cleanup', { productId: id });
    this.logger.log(`Deleted product: ${existing.name}`);
    return true;
  }

  private getSortMeta(sort?: ProductSort): { field: string; direction: 'asc' | 'desc' } {
    if (!sort) return { field: 'createdAt', direction: 'desc' };

    const direction = sort.direction === 'ASC' ? ('asc' as const) : ('desc' as const);

    switch (sort.field) {
      case 'NAME':
        return { field: 'name', direction };
      case 'CREATED_AT':
        return { field: 'createdAt', direction };
      case 'PRICE':
      case 'POSITION':
      default:
        return { field: 'createdAt', direction };
    }
  }

  private buildCursorFilter(
    cursor: string,
    sortMeta: { field: string; direction: 'asc' | 'desc' },
  ): Prisma.ProductWhereInput {
    const decoded = decodeCompositeCursor(cursor);
    const primaryComparator = sortMeta.direction === 'asc' ? 'gt' : 'lt';

    // For id-only sort or legacy cursors, simple id filter is correct
    if (sortMeta.field === 'id' || decoded.sortField === 'id') {
      return { id: { gt: decoded.id } };
    }

    // Composite keyset: (sortField > value) OR (sortField = value AND id > cursorId)
    // id tiebreaker is always 'gt' because buildOrderBy always appends { id: 'asc' }
    const sortValue = deserializeCursorValue(decoded.sortValue, sortMeta.field);
    return {
      OR: [
        { [sortMeta.field]: { [primaryComparator]: sortValue } },
        {
          [sortMeta.field]: sortValue,
          id: { gt: decoded.id },
        },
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

  private async buildWhereClause(
    filter?: ProductFilter,
    channelId?: string,
  ): Promise<Prisma.ProductWhereInput> {
    const channelFilter: Prisma.ProductWhereInput = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    if (!filter) return { deletedAt: null, status: 'ACTIVE', ...channelFilter };

    const idsFilter: Prisma.ProductWhereInput = filter.ids?.length
      ? { id: { in: [...filter.ids] } }
      : {};

    const statusFilter = filter.status
      ? { status: filter.status as Prisma.EnumProductStatusFilter }
      : filter.search
        ? {}
        : { status: 'ACTIVE' as const };

    const searchFilter: Prisma.ProductWhereInput = filter.search
      ? {
          OR: [
            { id: { contains: filter.search, mode: 'insensitive' as const } },
            { name: { contains: filter.search, mode: 'insensitive' as const } },
            { slug: { contains: filter.search, mode: 'insensitive' as const } },
            {
              variants: {
                some: {
                  sku: { contains: filter.search, mode: 'insensitive' as const },
                  deletedAt: null,
                },
              },
            },
            {
              variants: {
                some: {
                  name: { contains: filter.search, mode: 'insensitive' as const },
                  deletedAt: null,
                },
              },
            },
            {
              variants: {
                some: {
                  id: { contains: filter.search, mode: 'insensitive' as const },
                  deletedAt: null,
                },
              },
            },
          ],
        }
      : {};

    let categoryFilter: Prisma.ProductWhereInput = {};
    if (filter.categorySlug) {
      const slugs = await this.collectCategorySlugs(filter.categorySlug);
      categoryFilter = {
        categories: {
          some: {
            category: { slug: { in: slugs }, deletedAt: null },
          },
        },
      };
    }

    const collectionFilter: Prisma.ProductWhereInput = filter.collectionSlug
      ? {
          collections: {
            some: {
              collection: { slug: filter.collectionSlug, deletedAt: null },
            },
          },
        }
      : {};

    const priceFilter: Prisma.ProductWhereInput =
      filter.minPrice !== undefined || filter.maxPrice !== undefined
        ? {
            variants: {
              some: {
                deletedAt: null,
                prices: {
                  some: {
                    ...(filter.currency ? { currencyCode: filter.currency } : {}),
                    ...(filter.minPrice !== undefined || filter.maxPrice !== undefined
                      ? {
                          amount: {
                            ...(filter.minPrice !== undefined ? { gte: filter.minPrice } : {}),
                            ...(filter.maxPrice !== undefined ? { lte: filter.maxPrice } : {}),
                          },
                        }
                      : {}),
                  },
                },
              },
            },
          }
        : {};

    const attributeFilter: Prisma.ProductWhereInput = filter.attributes?.length
      ? {
          AND: filter.attributes.map((attr) => ({
            attributeValues: {
              some: {
                attributeDefinition: { slug: attr.slug },
                OR: attr.values.map((v) => ({
                  value: { equals: v },
                })),
              },
            },
          })),
        }
      : {};

    return {
      deletedAt: null,
      ...idsFilter,
      ...statusFilter,
      ...searchFilter,
      ...categoryFilter,
      ...collectionFilter,
      ...priceFilter,
      ...attributeFilter,
      ...channelFilter,
    };
  }

  // Keyset pagination: sort by requested field with id as tiebreaker.
  // Cursor encodes (sortValue, id) for correct composite WHERE.
  private buildOrderBy(sort?: ProductSort): Prisma.ProductOrderByWithRelationInput[] {
    if (!sort) return [{ createdAt: 'desc' }, { id: 'asc' }];

    const direction = sort.direction === 'ASC' ? 'asc' : 'desc';

    switch (sort.field) {
      case 'NAME':
        return [{ name: direction }, { id: 'asc' }];
      case 'CREATED_AT':
        return [{ createdAt: direction }, { id: 'asc' }];
      case 'PRICE':
      case 'POSITION':
        // PRICE and POSITION require keyset pagination on composite fields
        // which is not yet implemented. Fall back to createdAt for now.
        return [{ createdAt: direction }, { id: 'asc' }];
      default:
        return [{ createdAt: direction }, { id: 'asc' }];
    }
  }

  private async assertProductInChannel(productId: string, channelId: string): Promise<void> {
    const assignment = await this.prisma.productSalesChannel.findUnique({
      where: {
        productId_salesChannelId: { productId, salesChannelId: channelId },
      },
    });
    if (!assignment) {
      throw new ForbiddenException('Access denied: product does not belong to your channel');
    }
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

      // Skip validation for empty values — product-level attributes are assignments, not values
      if (attr.value === '' || attr.value === null || attr.value === undefined) {
        continue;
      }

      const result = this.attributeValidation.validate(definition, attr.value);
      if (!result.valid) {
        throw new CatalogError(`Invalid value for attribute "${definition.name}": ${result.error}`);
      }
    }
  }
}
