import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service.js';
import type { ProductVariant } from '@prisma/client';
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

@Injectable()
export class VariantsService {
  private readonly logger = new Logger(VariantsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attributeValidation: AttributeValidationService,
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

    const maxPosition = await this.prisma.productVariant.aggregate({
      _max: { position: true },
      where: { productId },
    });

    return this.prisma.$transaction(async (tx) => {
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
  }

  async update(id: string, input: UpdateVariantInput): Promise<ProductVariant | null> {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    if (input.attributes?.length) {
      await this.validateAttributes(input.attributes);
    }

    return this.prisma.$transaction(async (tx) => {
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
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    await this.prisma.productVariant.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Deleted variant: ${existing.sku}`);
    return true;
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
