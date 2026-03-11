import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { slugify } from '../../../common/utils/slugify.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import type { Bundle } from '@prisma/client';

export interface CreateBundleData {
  readonly name: string;
  readonly slug?: string;
  readonly description?: string;
  readonly items: readonly { readonly variantId: string; readonly quantity: number }[];
  readonly prices: readonly { readonly currencyCode: string; readonly amount: number }[];
}

export interface UpdateBundleData {
  readonly name?: string;
  readonly description?: string;
  readonly items?: readonly { readonly variantId: string; readonly quantity: number }[];
  readonly prices?: readonly { readonly currencyCode: string; readonly amount: number }[];
}

export interface BundleConnectionResult {
  readonly edges: readonly { readonly node: Bundle; readonly cursor: string }[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

const BUNDLE_INCLUDE = {
  items: {
    orderBy: { position: 'asc' as const },
    include: {
      variant: {
        include: {
          product: true,
          prices: true,
          media: { orderBy: { position: 'asc' as const } },
        },
      },
    },
  },
  prices: true,
} as const;

@Injectable()
export class BundlesService {
  private readonly logger = new Logger(BundlesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(first: number = 20, after?: string): Promise<BundleConnectionResult> {
    const take = Math.min(Math.max(1, first), 100);
    const where = { deletedAt: null };

    const cursorFilter = after ? { id: { gt: decodeCursor(after) } } : {};

    const [bundles, totalCount] = await Promise.all([
      this.prisma.bundle.findMany({
        where: { ...where, ...cursorFilter },
        take: take + 1,
        orderBy: { createdAt: 'asc' },
        include: BUNDLE_INCLUDE,
      }),
      this.prisma.bundle.count({ where }),
    ]);

    const hasNextPage = bundles.length > take;
    const nodes = hasNextPage ? bundles.slice(0, take) : bundles;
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

  async findById(id: string) {
    return this.prisma.bundle.findFirst({
      where: { id, deletedAt: null },
      include: BUNDLE_INCLUDE,
    });
  }

  async create(input: CreateBundleData) {
    const slug = input.slug ?? slugify(input.name);

    const existing = await this.prisma.bundle.findFirst({
      where: { slug, deletedAt: null },
    });
    if (existing) return { error: 'SLUG_TAKEN' as const };

    const bundle = await this.prisma.$transaction(async (tx) => {
      const created = await tx.bundle.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
          items: {
            create: input.items.map((item, index) => ({
              variantId: item.variantId,
              quantity: item.quantity,
              position: index,
            })),
          },
          prices: {
            create: input.prices.map((price) => ({
              currencyCode: price.currencyCode,
              amount: price.amount,
            })),
          },
        },
        include: BUNDLE_INCLUDE,
      });
      return created;
    });

    this.logger.log(`Created bundle: ${bundle.name} (${bundle.slug})`);
    return bundle;
  }

  async update(id: string, input: UpdateBundleData) {
    const existing = await this.prisma.bundle.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    const bundle = await this.prisma.$transaction(async (tx) => {
      if (input.items) {
        await tx.bundleItem.deleteMany({ where: { bundleId: id } });
        await tx.bundleItem.createMany({
          data: input.items.map((item, index) => ({
            bundleId: id,
            variantId: item.variantId,
            quantity: item.quantity,
            position: index,
          })),
        });
      }

      if (input.prices) {
        await tx.bundlePrice.deleteMany({ where: { bundleId: id } });
        await tx.bundlePrice.createMany({
          data: input.prices.map((price) => ({
            bundleId: id,
            currencyCode: price.currencyCode,
            amount: price.amount,
          })),
        });
      }

      return tx.bundle.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.description !== undefined && { description: input.description }),
        },
        include: BUNDLE_INCLUDE,
      });
    });

    this.logger.log(`Updated bundle: ${bundle.name}`);
    return bundle;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.bundle.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    await this.prisma.bundle.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Deleted bundle: ${existing.name}`);
    return true;
  }

  async publish(id: string) {
    const existing = await this.prisma.bundle.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;
    if (existing.status !== 'DRAFT') return { error: 'INVALID_STATUS' as const };

    const bundle = await this.prisma.bundle.update({
      where: { id },
      data: { status: 'ACTIVE' },
      include: BUNDLE_INCLUDE,
    });

    this.logger.log(`Published bundle: ${bundle.name}`);
    return bundle;
  }

  async archive(id: string) {
    const existing = await this.prisma.bundle.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;
    if (existing.status !== 'ACTIVE') return { error: 'INVALID_STATUS' as const };

    const bundle = await this.prisma.bundle.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: BUNDLE_INCLUDE,
    });

    this.logger.log(`Archived bundle: ${bundle.name}`);
    return bundle;
  }
}
