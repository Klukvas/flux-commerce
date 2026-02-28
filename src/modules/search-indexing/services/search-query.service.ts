import { Injectable, Logger } from '@nestjs/common';
import { SearchService } from '../../../common/search/search.service.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { SearchResultModel, SearchHitModel } from '../models/search-result.model.js';

interface SearchInput {
  readonly query: string;
  readonly filters?: ReadonlyArray<{
    readonly field: string;
    readonly values: readonly string[];
  }>;
  readonly page?: number;
  readonly limit?: number;
  readonly sort?: string;
}

const INDEX_NAME = 'products';

@Injectable()
export class SearchQueryService {
  private readonly logger = new Logger(SearchQueryService.name);

  constructor(
    private readonly search: SearchService,
    private readonly prisma: PrismaService,
  ) {}

  async searchProducts(input: SearchInput): Promise<SearchResultModel> {
    const page = input.page ?? 1;
    const limit = input.limit ?? 20;
    const offset = (page - 1) * limit;

    const filter = this.buildMeilisearchFilter(input.filters);
    const sort = input.sort ? [input.sort] : undefined;

    const facetAttributes = await this.getFacetAttributes();

    const response = await this.search.client.index(INDEX_NAME).search(input.query, {
      filter: filter.length > 0 ? filter : undefined,
      limit,
      offset,
      sort,
      facets: facetAttributes,
    });

    const hits: SearchHitModel[] = (response.hits as Record<string, unknown>[]).map((hit) => ({
      id: String(hit['id']),
      title: String(hit['title']),
      slug: String(hit['slug']),
      description: hit['description'] != null ? String(hit['description']) : null,
      price: hit['price'] != null ? Number(hit['price']) : null,
      imageUrl: hit['imageUrl'] != null ? String(hit['imageUrl']) : null,
      score: hit['_rankingScore'] != null ? Number(hit['_rankingScore']) : null,
    }));

    return {
      hits,
      query: input.query,
      totalHits:
        typeof response.estimatedTotalHits === 'number' ? response.estimatedTotalHits : hits.length,
      processingTimeMs: response.processingTimeMs,
      facetDistribution: response.facetDistribution ?? null,
    };
  }

  async searchWithFallback(input: SearchInput): Promise<SearchResultModel> {
    try {
      return await this.searchProducts(input);
    } catch (error) {
      this.logger.warn(
        `Meilisearch unavailable, falling back to database search: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      return this.searchFromDatabase(input);
    }
  }

  private async searchFromDatabase(input: SearchInput): Promise<SearchResultModel> {
    const page = input.page ?? 1;
    const limit = input.limit ?? 20;
    const offset = (page - 1) * limit;

    const startTime = Date.now();

    const [products, totalCount] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          OR: [
            { name: { contains: input.query, mode: 'insensitive' } },
            { description: { contains: input.query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          variants: {
            where: { deletedAt: null },
            include: { prices: true },
          },
          media: {
            orderBy: { position: 'asc' as const },
            take: 1,
          },
        },
      }),
      this.prisma.product.count({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          OR: [
            { name: { contains: input.query, mode: 'insensitive' } },
            { description: { contains: input.query, mode: 'insensitive' } },
          ],
        },
      }),
    ]);

    const processingTimeMs = Date.now() - startTime;

    const hits: SearchHitModel[] = products.map((product) => {
      const allPrices = product.variants.flatMap((v) => v.prices.map((p) => p.amount));
      const lowestPrice = allPrices.length > 0 ? Math.min(...allPrices) : null;
      const imageUrl = product.media.length > 0 ? (product.media[0] as { url: string }).url : null;

      return {
        id: product.id,
        title: product.name,
        slug: product.slug,
        description: product.description,
        price: lowestPrice,
        imageUrl,
        score: null,
      };
    });

    return {
      hits,
      query: input.query,
      totalHits: totalCount,
      processingTimeMs,
      facetDistribution: null,
    };
  }

  private buildMeilisearchFilter(
    filters?: ReadonlyArray<{
      readonly field: string;
      readonly values: readonly string[];
    }>,
  ): string[] {
    if (!filters || filters.length === 0) return [];

    return filters.map((filter) => {
      // Sanitize field name: allow only alphanumeric, underscore, dot
      const safeField = filter.field.replace(/[^a-zA-Z0-9_.]/g, '');
      // Escape double quotes in values to prevent filter injection
      const escapeValue = (v: string): string => v.replace(/"/g, '\\"');

      if (filter.values.length === 1) {
        return `${safeField} = "${escapeValue(filter.values[0])}"`;
      }
      const valueList = filter.values.map((v) => `"${escapeValue(v)}"`).join(', ');
      return `${safeField} IN [${valueList}]`;
    });
  }

  private async getFacetAttributes(): Promise<string[]> {
    const baseFacets = ['categoryIds'];

    try {
      const definitions = await this.prisma.attributeDefinition.findMany({
        where: { isFilterable: true },
      });

      const attrFacets = definitions.map((def) => {
        switch (def.type) {
          case 'NUMBER':
            return `attr_${def.slug}_num`;
          case 'BOOLEAN':
            return `attr_${def.slug}_bool`;
          default:
            return `attr_${def.slug}`;
        }
      });

      return [...baseFacets, ...attrFacets];
    } catch {
      return baseFacets;
    }
  }
}
