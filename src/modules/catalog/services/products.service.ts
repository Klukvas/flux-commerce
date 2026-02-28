import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { slugify } from '../../../common/utils/slugify.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service.js';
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
  readonly attributes?: readonly { readonly definitionId: string; readonly value: unknown }[];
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
  readonly attributes?: readonly { readonly definitionId: string; readonly value: unknown }[];
}

export interface ProductFilter {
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
  ) {}

  async findAll(
    filter?: ProductFilter,
    sort?: ProductSort,
    first: number = 20,
    after?: string,
  ): Promise<ProductConnectionResult> {
    const take = Math.min(Math.max(1, first), 100);
    const where = this.buildWhereClause(filter);

    // Cursor-based pagination uses composite (sortField, id) keyset.
    // We always append id as secondary sort for stable ordering.
    const orderBy = this.buildOrderBy(sort);

    const cursorFilter: Prisma.ProductWhereInput = after ? { id: { gt: decodeCursor(after) } } : {};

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
      cursor: encodeCursor(node.id),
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

  async findBySlug(slug: string): Promise<Product | null> {
    return this.prisma.product.findFirst({
      where: { slug, status: 'ACTIVE', deletedAt: null },
      include: PRODUCT_INCLUDE,
    });
  }

  async findById(id: string): Promise<Product | null> {
    return this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: PRODUCT_INCLUDE,
    });
  }

  async create(input: CreateProductInput): Promise<Product> {
    const slug = input.slug ?? slugify(input.name);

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
          status: input.status ?? 'DRAFT',
          metadata: input.metadata as never,
          metaTitle: input.metaTitle,
          metaDescription: input.metaDescription,
          ogImageUrl: input.ogImageUrl,
        },
      });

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
          })),
        });
      }

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: PRODUCT_INCLUDE,
      });
    });
  }

  async update(id: string, input: UpdateProductInput): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    return this.prisma.$transaction(async (tx) => {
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
            })),
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: PRODUCT_INCLUDE,
      });
    });
  }

  async publish(id: string): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (existing.status !== 'DRAFT') {
      throw new CatalogError('Only DRAFT products can be published');
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: { status: 'ACTIVE' },
      include: PRODUCT_INCLUDE,
    });

    this.events.emit('product.published', { productId: id });
    this.logger.log(`Published product: ${product.name}`);
    return product;
  }

  async archive(id: string): Promise<Product | null> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (existing.status !== 'ACTIVE') {
      throw new CatalogError('Only ACTIVE products can be archived');
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: PRODUCT_INCLUDE,
    });

    this.events.emit('product.archived', { productId: id });
    this.logger.log(`Archived product: ${product.name}`);
    return product;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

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

    this.events.emit('product.deleted', { productId: id });
    this.logger.log(`Deleted product: ${existing.name}`);
    return true;
  }

  private buildWhereClause(filter?: ProductFilter): Prisma.ProductWhereInput {
    if (!filter) return { deletedAt: null, status: 'ACTIVE' };

    const statusFilter = filter.status
      ? { status: filter.status as Prisma.EnumProductStatusFilter }
      : { status: 'ACTIVE' as const };

    const searchFilter: Prisma.ProductWhereInput = filter.search
      ? {
          OR: [
            { name: { contains: filter.search, mode: 'insensitive' as const } },
            { description: { contains: filter.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const categoryFilter: Prisma.ProductWhereInput = filter.categorySlug
      ? {
          categories: {
            some: {
              category: { slug: filter.categorySlug, deletedAt: null },
            },
          },
        }
      : {};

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
      ...statusFilter,
      ...searchFilter,
      ...categoryFilter,
      ...collectionFilter,
      ...priceFilter,
      ...attributeFilter,
    };
  }

  // Cursor pagination only supports id-based ordering for correctness.
  // Sort by NAME or CREATED_AT includes id as tiebreaker.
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
