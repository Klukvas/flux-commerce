import { Injectable, Logger } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { CategoryCacheService } from './category-cache.service.js';
import { slugify } from '../../../common/utils/slugify.js';
import type { Category } from '@prisma/client';

export interface CreateCategoryInput {
  readonly name: string;
  readonly slug?: string;
  readonly description?: string;
  readonly parentId?: string;
  readonly position?: number;
  readonly metaTitle?: string;
  readonly metaDescription?: string;
}

export interface UpdateCategoryInput {
  readonly name?: string;
  readonly description?: string;
  readonly parentId?: string | null;
  readonly position?: number;
  readonly metaTitle?: string;
  readonly metaDescription?: string;
}

const INCLUDE_CHILDREN = {
  children: {
    where: { deletedAt: null },
    orderBy: { position: 'asc' as const },
    include: {
      _count: { select: { products: { where: { product: { deletedAt: null } } } } },
    },
  },
} as const;

const INCLUDE_PRODUCT_COUNT = {
  _count: { select: { products: { where: { product: { deletedAt: null } } } } },
} as const;

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly categoryCache: CategoryCacheService,
  ) {}

  async findAll(parentId?: string, channelId?: string): Promise<Category[]> {
    const treePart = parentId ?? 'root';
    const cacheKey = channelId ? `${channelId}:${treePart}` : treePart;
    const cached = await this.categoryCache.getTree(cacheKey);
    if (cached) return cached as Category[];

    const channelFilter = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    const categories = await this.prisma.category.findMany({
      where: {
        deletedAt: null,
        parentId: parentId ?? null,
        ...channelFilter,
      },
      orderBy: { position: 'asc' },
      include: { ...INCLUDE_CHILDREN, ...INCLUDE_PRODUCT_COUNT },
    });

    await this.categoryCache.setTree(cacheKey, categories);
    return categories;
  }

  async findBySlug(slug: string, channelId?: string): Promise<Category | null> {
    const cacheSlug = channelId ? `${channelId}:${slug}` : slug;
    const cached = await this.categoryCache.getBySlug(cacheSlug);
    if (cached) return cached as Category;

    const channelFilter = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    const category = await this.prisma.category.findFirst({
      where: { slug, deletedAt: null, ...channelFilter },
      include: {
        ...INCLUDE_CHILDREN,
        ...INCLUDE_PRODUCT_COUNT,
        parent: true,
      },
    });

    if (category) {
      await this.categoryCache.setOne(category.id, cacheSlug, category);
    }

    return category;
  }

  async findById(id: string, channelId?: string): Promise<Category | null> {
    const cacheId = channelId ? `${channelId}:${id}` : id;
    const cached = await this.categoryCache.getById(cacheId);
    if (cached) return cached as Category;

    const channelFilter = channelId
      ? { salesChannels: { some: { salesChannelId: channelId } } }
      : {};

    const category = await this.prisma.category.findFirst({
      where: { id, deletedAt: null, ...channelFilter },
      include: {
        ...INCLUDE_CHILDREN,
        ...INCLUDE_PRODUCT_COUNT,
        parent: true,
      },
    });

    if (category) {
      await this.categoryCache.setOne(cacheId, category.slug, category);
    }

    return category;
  }

  async create(input: CreateCategoryInput, channelId?: string): Promise<Category> {
    const slug = input.slug ?? slugify(input.name);

    if (input.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: input.parentId, deletedAt: null },
      });
      if (!parent) {
        throw new CatalogError('Parent category not found');
      }
    }

    const category = await this.prisma.$transaction(async (tx) => {
      const cat = await tx.category.create({
        data: {
          slug,
          name: input.name,
          description: input.description,
          parentId: input.parentId,
          position: input.position ?? 0,
          metaTitle: input.metaTitle,
          metaDescription: input.metaDescription,
        },
        include: { ...INCLUDE_CHILDREN, ...INCLUDE_PRODUCT_COUNT },
      });

      // Auto-assign to seller's channel
      if (channelId) {
        await tx.categorySalesChannel.create({
          data: { categoryId: cat.id, salesChannelId: channelId },
        });
      }

      return cat;
    });

    await this.categoryCache.invalidateAll();
    this.logger.log(`Created category: ${category.name} (${category.slug})`);
    return category;
  }

  async update(
    id: string,
    input: UpdateCategoryInput,
    channelId?: string,
  ): Promise<Category | null> {
    const existing = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (channelId) {
      await this.assertCategoryInChannel(id, channelId);
    }

    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === id) {
        throw new CatalogError('Category cannot be its own parent');
      }

      // Walk the ancestor chain to detect circular references
      let currentParentId: string | null = input.parentId;
      while (currentParentId) {
        const ancestor: { id: string; parentId: string | null } | null =
          await this.prisma.category.findFirst({
            where: { id: currentParentId, deletedAt: null },
            select: { id: true, parentId: true },
          });
        if (!ancestor) {
          throw new CatalogError('Parent category not found');
        }
        if (ancestor.parentId === id) {
          throw new CatalogError('Circular parent reference detected');
        }
        currentParentId = ancestor.parentId;
      }
    }

    const category = await this.prisma.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        ...(input.position !== undefined && { position: input.position }),
        ...(input.metaTitle !== undefined && { metaTitle: input.metaTitle }),
        ...(input.metaDescription !== undefined && { metaDescription: input.metaDescription }),
      },
      include: { ...INCLUDE_CHILDREN, ...INCLUDE_PRODUCT_COUNT },
    });

    await this.categoryCache.invalidateAll();
    return category;
  }

  async delete(id: string, channelId?: string): Promise<boolean> {
    const existing = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    if (channelId) {
      await this.assertCategoryInChannel(id, channelId);
    }

    const childCount = await this.prisma.category.count({
      where: { parentId: id, deletedAt: null },
    });
    if (childCount > 0) {
      throw new CatalogError('Cannot delete category that has children. Delete children first.');
    }

    await this.prisma.category.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.categoryCache.invalidateAll();
    this.logger.log(`Deleted category: ${existing.name}`);
    return true;
  }
  private async assertCategoryInChannel(categoryId: string, channelId: string): Promise<void> {
    const link = await this.prisma.categorySalesChannel.findFirst({
      where: { categoryId, salesChannelId: channelId },
    });
    if (!link) {
      throw new ForbiddenException('Access denied: category does not belong to your channel');
    }
  }
}

export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogError';
  }
}
