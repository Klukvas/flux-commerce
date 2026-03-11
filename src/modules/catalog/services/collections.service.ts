import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { slugify } from '../../../common/utils/slugify.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import type { Collection } from '@prisma/client';

export interface CreateCollectionInput {
  readonly name: string;
  readonly slug?: string;
  readonly description?: string;
}

export interface UpdateCollectionInput {
  readonly name?: string;
  readonly description?: string;
}

export interface CollectionConnectionResult {
  readonly edges: readonly { readonly node: Collection; readonly cursor: string }[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

@Injectable()
export class CollectionsService {
  private readonly logger = new Logger(CollectionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    first: number = 20,
    after?: string,
    search?: string,
  ): Promise<CollectionConnectionResult> {
    const take = Math.min(Math.max(1, first), 100);
    const baseWhere: Record<string, unknown> = { deletedAt: null };

    if (search) {
      const term = search.trim();
      baseWhere.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { slug: { contains: term, mode: 'insensitive' } },
      ];
    }

    const where = baseWhere;
    const cursorFilter = after ? { id: { gt: decodeCursor(after) } } : {};

    const [collections, totalCount] = await Promise.all([
      this.prisma.collection.findMany({
        where: { ...where, ...cursorFilter },
        take: take + 1,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.collection.count({ where }),
    ]);

    const hasNextPage = collections.length > take;
    const nodes = hasNextPage ? collections.slice(0, take) : collections;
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

  async findBySlug(slug: string): Promise<Collection | null> {
    return this.prisma.collection.findFirst({
      where: { slug, deletedAt: null },
    });
  }

  async findById(id: string): Promise<Collection | null> {
    return this.prisma.collection.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async create(input: CreateCollectionInput): Promise<Collection> {
    const slug = input.slug ?? slugify(input.name);

    const collection = await this.prisma.collection.create({
      data: {
        slug,
        name: input.name,
        description: input.description,
      },
    });

    this.logger.log(`Created collection: ${collection.name} (${collection.slug})`);
    return collection;
  }

  async update(id: string, input: UpdateCollectionInput): Promise<Collection | null> {
    const existing = await this.prisma.collection.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    return this.prisma.collection.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
      },
    });
  }

  async findByIdWithProducts(id: string) {
    return this.prisma.collection.findFirst({
      where: { id, deletedAt: null },
      include: {
        products: {
          include: {
            product: {
              include: {
                media: { orderBy: { position: 'asc' } },
                variants: { include: { prices: true } },
              },
            },
          },
        },
      },
    });
  }

  async addProduct(collectionId: string, productId: string): Promise<boolean> {
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, deletedAt: null },
    });
    if (!collection) return false;

    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
    });
    if (!product) return false;

    await this.prisma.productCollection.upsert({
      where: { productId_collectionId: { productId, collectionId } },
      create: { productId, collectionId },
      update: {},
    });

    this.logger.log(`Added product ${productId} to collection ${collectionId}`);
    return true;
  }

  async removeProduct(collectionId: string, productId: string): Promise<boolean> {
    try {
      await this.prisma.productCollection.delete({
        where: { productId_collectionId: { productId, collectionId } },
      });
      this.logger.log(`Removed product ${productId} from collection ${collectionId}`);
      return true;
    } catch {
      return false;
    }
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.collection.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    await this.prisma.collection.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Deleted collection: ${existing.name}`);
    return true;
  }
}
