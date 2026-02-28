import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { SearchService } from '../../../common/search/search.service.js';
import type { AttributeType, Prisma } from '@prisma/client';

interface ProductWithRelations {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly status: string;
  readonly createdAt: Date;
  readonly categories: ReadonlyArray<{
    readonly categoryId: string;
    readonly category: { readonly name: string };
  }>;
  readonly variants: ReadonlyArray<{
    readonly sku: string;
    readonly prices: ReadonlyArray<{ readonly amount: number }>;
    readonly attributeValues: ReadonlyArray<{
      readonly attributeDefinition: {
        readonly slug: string;
        readonly type: AttributeType;
      };
      readonly value: unknown;
    }>;
  }>;
  readonly attributeValues: ReadonlyArray<{
    readonly attributeDefinition: {
      readonly slug: string;
      readonly type: AttributeType;
    };
    readonly value: unknown;
  }>;
  readonly media: ReadonlyArray<{ readonly url: string }>;
}

interface MeilisearchDocument {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly description: string | null;
  readonly status: string;
  readonly sku: readonly string[];
  readonly price: number | null;
  readonly categoryIds: readonly string[];
  readonly categoryNames: readonly string[];
  readonly imageUrl: string | null;
  readonly createdAt: number;
  readonly [key: string]: unknown;
}

const PRODUCT_INCLUDE = {
  variants: {
    where: { deletedAt: null },
    include: {
      prices: true,
      attributeValues: {
        include: { attributeDefinition: true },
      },
    },
  },
  categories: {
    include: { category: true },
  },
  attributeValues: {
    include: { attributeDefinition: true },
  },
  media: {
    orderBy: { position: 'asc' as const },
  },
} as const;

@Injectable()
export class SearchIndexingService implements OnModuleInit {
  private readonly logger = new Logger(SearchIndexingService.name);
  private readonly INDEX_NAME = 'products';

  constructor(
    private readonly prisma: PrismaService,
    private readonly search: SearchService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.configureIndex();
  }

  async configureIndex(): Promise<void> {
    try {
      const index = this.search.client.index(this.INDEX_NAME);

      await index.updateSettings({
        searchableAttributes: ['title', 'description', 'sku', 'categoryNames'],
        filterableAttributes: await this.getFilterableAttributes(),
        sortableAttributes: ['price', 'createdAt', 'title'],
      });

      this.logger.log('Search index configured successfully');
    } catch (error) {
      this.logger.warn(
        `Failed to configure search index: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async indexProduct(productId: string): Promise<void> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: PRODUCT_INCLUDE,
    });

    if (!product) {
      this.logger.warn(`Product not found for indexing: ${productId}`);
      return;
    }

    const document = this.buildDocument(product as unknown as ProductWithRelations);

    await this.search.client
      .index(this.INDEX_NAME)
      .addDocuments([document as Record<string, unknown>]);

    await this.prisma.searchDocument.upsert({
      where: {
        entityType_entityId_locale: {
          entityType: 'product',
          entityId: productId,
          locale: 'en',
        },
      },
      create: {
        entityType: 'product',
        entityId: productId,
        title: document.title,
        body: document.description,
        facets: this.extractFacets(document) as Prisma.InputJsonValue,
        sortData: { price: document.price, createdAt: document.createdAt },
        locale: 'en',
      },
      update: {
        title: document.title,
        body: document.description,
        facets: this.extractFacets(document) as Prisma.InputJsonValue,
        sortData: { price: document.price, createdAt: document.createdAt },
      },
    });

    this.logger.log(`Indexed product: ${product.name}`);
  }

  async deleteProduct(productId: string): Promise<void> {
    try {
      await this.search.client.index(this.INDEX_NAME).deleteDocument(productId);
    } catch (error) {
      this.logger.warn(
        `Failed to delete product from Meilisearch: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }

    await this.prisma.searchDocument.deleteMany({
      where: { entityType: 'product', entityId: productId },
    });

    this.logger.log(`Deleted product from index: ${productId}`);
  }

  async reindexAll(): Promise<number> {
    const products = await this.prisma.product.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      include: PRODUCT_INCLUDE,
    });

    // Build documents once, reuse for Meilisearch and PG
    const documentsWithProductId = products.map((product) => ({
      productId: product.id,
      document: this.buildDocument(product as unknown as ProductWithRelations),
    }));

    const documents = documentsWithProductId.map((d) => d.document);

    if (documents.length > 0) {
      await this.search.client
        .index(this.INDEX_NAME)
        .addDocuments(documents as Record<string, unknown>[]);
    }

    // Upsert SearchDocument records for each product
    await Promise.all(
      documentsWithProductId.map(({ productId, document: doc }) =>
        this.prisma.searchDocument.upsert({
          where: {
            entityType_entityId_locale: {
              entityType: 'product',
              entityId: productId,
              locale: 'en',
            },
          },
          create: {
            entityType: 'product',
            entityId: productId,
            title: doc.title,
            body: doc.description,
            facets: this.extractFacets(doc) as Prisma.InputJsonValue,
            sortData: { price: doc.price, createdAt: doc.createdAt },
            locale: 'en',
          },
          update: {
            title: doc.title,
            body: doc.description,
            facets: this.extractFacets(doc) as Prisma.InputJsonValue,
            sortData: { price: doc.price, createdAt: doc.createdAt },
          },
        }),
      ),
    );

    this.logger.log(`Reindexed ${documents.length} products`);
    return documents.length;
  }

  private buildDocument(product: ProductWithRelations): MeilisearchDocument {
    const allPrices = product.variants.flatMap((v) => v.prices.map((p) => p.amount));
    const lowestPrice = allPrices.length > 0 ? Math.min(...allPrices) : null;

    const skus = product.variants.map((v) => v.sku);

    const categoryIds = product.categories.map((c) => c.categoryId);
    const categoryNames = product.categories.map((c) => c.category.name);

    const imageUrl = product.media.length > 0 ? product.media[0].url : null;

    const attributes = this.flattenAttributes([
      ...product.attributeValues,
      ...product.variants.flatMap((v) => v.attributeValues),
    ]);

    return {
      id: product.id,
      title: product.name,
      slug: product.slug,
      description: product.description,
      status: product.status,
      sku: skus,
      price: lowestPrice,
      categoryIds,
      categoryNames,
      imageUrl,
      createdAt: product.createdAt.getTime(),
      ...attributes,
    };
  }

  private flattenAttributes(
    attributeValues: ReadonlyArray<{
      readonly attributeDefinition: {
        readonly slug: string;
        readonly type: AttributeType;
      };
      readonly value: unknown;
    }>,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const av of attributeValues) {
      const { slug, type } = av.attributeDefinition;
      const value = av.value;

      switch (type) {
        case 'SELECT':
          result[`attr_${slug}`] = String(value);
          break;
        case 'MULTI_SELECT':
          result[`attr_${slug}`] = Array.isArray(value)
            ? (value as unknown[]).map(String)
            : [String(value)];
          break;
        case 'NUMBER':
          result[`attr_${slug}_num`] = Number(value);
          break;
        case 'BOOLEAN':
          result[`attr_${slug}_bool`] = Boolean(value);
          break;
        case 'TEXT':
        case 'DATE':
        case 'COLOR':
        default:
          result[`attr_${slug}`] = String(value);
          break;
      }
    }

    return result;
  }

  private async getFilterableAttributes(): Promise<string[]> {
    const baseAttributes = ['status', 'categoryIds', 'price'];

    try {
      const definitions = await this.prisma.attributeDefinition.findMany({
        where: { isFilterable: true },
      });

      const attrFields = definitions.map((def) => {
        switch (def.type) {
          case 'NUMBER':
            return `attr_${def.slug}_num`;
          case 'BOOLEAN':
            return `attr_${def.slug}_bool`;
          default:
            return `attr_${def.slug}`;
        }
      });

      return [...baseAttributes, ...attrFields];
    } catch {
      return baseAttributes;
    }
  }

  private extractFacets(document: MeilisearchDocument): Record<string, unknown> {
    const facets: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(document)) {
      if (key.startsWith('attr_')) {
        facets[key] = value;
      }
    }

    facets['categoryIds'] = document.categoryIds;
    facets['price'] = document.price;

    return facets;
  }
}
