import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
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
  },
} as const;

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(parentId?: string): Promise<Category[]> {
    return this.prisma.category.findMany({
      where: {
        deletedAt: null,
        parentId: parentId ?? null,
      },
      orderBy: { position: 'asc' },
      include: INCLUDE_CHILDREN,
    });
  }

  async findBySlug(slug: string): Promise<Category | null> {
    return this.prisma.category.findFirst({
      where: { slug, deletedAt: null },
      include: {
        ...INCLUDE_CHILDREN,
        parent: true,
      },
    });
  }

  async findById(id: string): Promise<Category | null> {
    return this.prisma.category.findFirst({
      where: { id, deletedAt: null },
      include: {
        ...INCLUDE_CHILDREN,
        parent: true,
      },
    });
  }

  async create(input: CreateCategoryInput): Promise<Category> {
    const slug = input.slug ?? slugify(input.name);

    if (input.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: input.parentId, deletedAt: null },
      });
      if (!parent) {
        throw new CatalogError('Parent category not found');
      }
    }

    const category = await this.prisma.category.create({
      data: {
        slug,
        name: input.name,
        description: input.description,
        parentId: input.parentId,
        position: input.position ?? 0,
        metaTitle: input.metaTitle,
        metaDescription: input.metaDescription,
      },
      include: INCLUDE_CHILDREN,
    });

    this.logger.log(`Created category: ${category.name} (${category.slug})`);
    return category;
  }

  async update(id: string, input: UpdateCategoryInput): Promise<Category | null> {
    const existing = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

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

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        ...(input.position !== undefined && { position: input.position }),
        ...(input.metaTitle !== undefined && { metaTitle: input.metaTitle }),
        ...(input.metaDescription !== undefined && { metaDescription: input.metaDescription }),
      },
      include: INCLUDE_CHILDREN,
    });
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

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

    this.logger.log(`Deleted category: ${existing.name}`);
    return true;
  }
}

export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogError';
  }
}
