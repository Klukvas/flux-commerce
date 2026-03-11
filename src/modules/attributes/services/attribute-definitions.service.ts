import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { AttributeCacheService } from './attribute-cache.service.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { slugify } from '../../../common/utils/slugify.js';
import type { AttributeDefinition, AttributeOption } from '@prisma/client';

export interface CreateDefinitionInput {
  readonly name: string;
  readonly slug?: string;
  readonly type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT' | 'DATE' | 'COLOR';
  readonly isFilterable?: boolean;
  readonly isVisible?: boolean;
  readonly position?: number;
}

export interface UpdateDefinitionInput {
  readonly name?: string;
  readonly isFilterable?: boolean;
  readonly isVisible?: boolean;
  readonly position?: number;
}

export interface CreateOptionInput {
  readonly label: string;
  readonly value: string;
  readonly position?: number;
}

export interface UpdateOptionInput {
  readonly label?: string;
  readonly position?: number;
}

export interface PaginatedDefinitions {
  readonly definitions: readonly (AttributeDefinition & { options: AttributeOption[] })[];
  readonly total: number;
}

const INCLUDE_OPTIONS = { options: { orderBy: { position: 'asc' as const } } } as const;

@Injectable()
export class AttributeDefinitionsService {
  private readonly logger = new Logger(AttributeDefinitionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attributeCache: AttributeCacheService,
  ) {}

  async findAll(page: number = 1, limit: number = 20): Promise<PaginatedDefinitions> {
    const safeLimit = Math.min(Math.max(1, limit), 100);

    const cached = await this.attributeCache.getList(page, safeLimit);
    if (cached) return cached as PaginatedDefinitions;

    const [definitions, total] = await Promise.all([
      this.prisma.attributeDefinition.findMany({
        skip: (page - 1) * safeLimit,
        take: safeLimit,
        orderBy: { position: 'asc' },
        include: INCLUDE_OPTIONS,
      }),
      this.prisma.attributeDefinition.count(),
    ]);

    const result = { definitions, total };
    await this.attributeCache.setList(page, safeLimit, result);
    return result;
  }

  async findById(
    id: string,
  ): Promise<(AttributeDefinition & { options: AttributeOption[] }) | null> {
    const cached = await this.attributeCache.getById(id);
    if (cached) return cached as AttributeDefinition & { options: AttributeOption[] };

    const definition = await this.prisma.attributeDefinition.findUnique({
      where: { id },
      include: INCLUDE_OPTIONS,
    });

    if (definition) {
      await this.attributeCache.setOne(definition.id, definition.slug, definition);
    }

    return definition;
  }

  async findBySlug(
    slug: string,
  ): Promise<(AttributeDefinition & { options: AttributeOption[] }) | null> {
    const cached = await this.attributeCache.getBySlug(slug);
    if (cached) return cached as AttributeDefinition & { options: AttributeOption[] };

    const definition = await this.prisma.attributeDefinition.findUnique({
      where: { slug },
      include: INCLUDE_OPTIONS,
    });

    if (definition) {
      await this.attributeCache.setOne(definition.id, definition.slug, definition);
    }

    return definition;
  }

  async create(
    input: CreateDefinitionInput,
  ): Promise<AttributeDefinition & { options: AttributeOption[] }> {
    const slug = input.slug ?? slugify(input.name);

    if (!slug) {
      throw new ValidationError([{ field: 'name', message: 'Name must produce a valid slug' }]);
    }

    try {
      const definition = await this.prisma.attributeDefinition.create({
        data: {
          name: input.name,
          slug,
          type: input.type,
          isFilterable: input.isFilterable ?? false,
          isVisible: input.isVisible ?? true,
          position: input.position ?? 0,
        },
        include: INCLUDE_OPTIONS,
      });

      await this.attributeCache.invalidateAll();
      this.logger.log(`Created attribute definition: ${definition.name} (${definition.slug})`);
      return definition;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ValidationError([
          { field: 'slug', message: `Attribute definition with slug "${slug}" already exists` },
        ]);
      }
      throw error;
    }
  }

  async update(
    id: string,
    input: UpdateDefinitionInput,
  ): Promise<(AttributeDefinition & { options: AttributeOption[] }) | null> {
    const existing = await this.prisma.attributeDefinition.findUnique({ where: { id } });
    if (!existing) return null;

    const definition = await this.prisma.attributeDefinition.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.isFilterable !== undefined && { isFilterable: input.isFilterable }),
        ...(input.isVisible !== undefined && { isVisible: input.isVisible }),
        ...(input.position !== undefined && { position: input.position }),
      },
      include: INCLUDE_OPTIONS,
    });

    await this.attributeCache.invalidateAll();
    return definition;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.attributeDefinition.findUnique({ where: { id } });
    if (!existing) return false;

    const [productUsage, variantUsage] = await Promise.all([
      this.prisma.productAttributeValue.count({
        where: { attributeDefinitionId: id },
      }),
      this.prisma.variantAttributeValue.count({
        where: { attributeDefinitionId: id },
      }),
    ]);

    if (productUsage > 0 || variantUsage > 0) {
      throw new ValidationError([
        {
          field: 'id',
          message: 'Cannot delete attribute definition that is in use by products or variants',
        },
      ]);
    }

    await this.prisma.attributeDefinition.delete({ where: { id } });
    await this.attributeCache.invalidateAll();
    this.logger.log(`Deleted attribute definition: ${existing.name}`);
    return true;
  }

  async createOption(definitionId: string, input: CreateOptionInput): Promise<AttributeOption> {
    const definition = await this.prisma.attributeDefinition.findUnique({
      where: { id: definitionId },
    });
    if (!definition) {
      throw new NotFoundError('AttributeDefinition', definitionId);
    }

    if (definition.type !== 'SELECT' && definition.type !== 'MULTI_SELECT') {
      throw new ValidationError([
        {
          field: 'type',
          message: `Options can only be added to SELECT or MULTI_SELECT attributes, not ${definition.type}`,
        },
      ]);
    }

    try {
      const option = await this.prisma.attributeOption.create({
        data: {
          attributeDefinitionId: definitionId,
          label: input.label,
          value: input.value,
          position: input.position ?? 0,
        },
      });

      await this.attributeCache.invalidateAll();
      return option;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ValidationError([
          {
            field: 'value',
            message: `Option with value "${input.value}" already exists for this attribute`,
          },
        ]);
      }
      throw error;
    }
  }

  async updateOption(id: string, input: UpdateOptionInput): Promise<AttributeOption | null> {
    const existing = await this.prisma.attributeOption.findUnique({ where: { id } });
    if (!existing) return null;

    const option = await this.prisma.attributeOption.update({
      where: { id },
      data: {
        ...(input.label !== undefined && { label: input.label }),
        ...(input.position !== undefined && { position: input.position }),
      },
    });

    await this.attributeCache.invalidateAll();
    return option;
  }

  async deleteOption(id: string): Promise<boolean> {
    const existing = await this.prisma.attributeOption.findUnique({
      where: { id },
      include: { attributeDefinition: true },
    });
    if (!existing) return false;

    const [productUsage, variantUsage] = await Promise.all([
      this.prisma.productAttributeValue.count({
        where: {
          attributeDefinitionId: existing.attributeDefinitionId,
          value: { equals: existing.value },
        },
      }),
      this.prisma.variantAttributeValue.count({
        where: {
          attributeDefinitionId: existing.attributeDefinitionId,
          value: { equals: existing.value },
        },
      }),
    ]);

    if (productUsage > 0 || variantUsage > 0) {
      throw new ValidationError([
        {
          field: 'id',
          message: 'Cannot delete attribute option that is referenced by attribute values',
        },
      ]);
    }

    await this.prisma.attributeOption.delete({ where: { id } });
    await this.attributeCache.invalidateAll();
    return true;
  }
}
