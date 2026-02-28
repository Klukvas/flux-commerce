import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { SearchProductsPayload, ReindexProductsPayload } from '../models/search-payloads.model.js';
import { SearchProductsInput, searchProductsSchema } from '../dto/search-products.input.js';
import { SearchQueryService } from '../services/search-query.service.js';

@Resolver()
export class SearchResolver {
  constructor(
    private readonly searchQueryService: SearchQueryService,
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.SEARCH_INDEXING) private readonly queue: Queue,
  ) {}

  @Public()
  @Query(() => SearchProductsPayload)
  async searchProducts(
    @Args('input') input: SearchProductsInput,
  ): Promise<typeof SearchProductsPayload> {
    const validation = searchProductsSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.searchQueryService.searchWithFallback(validation.data);
    return { result };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ReindexProductsPayload)
  async reindexProducts(): Promise<typeof ReindexProductsPayload> {
    const indexJob = await this.prisma.indexJob.create({
      data: {
        entityType: 'product',
        action: 'REINDEX_ALL',
        status: 'PENDING',
      },
    });

    await this.queue.add(
      'reindex-all',
      {
        entityType: 'product',
        action: 'REINDEX_ALL',
      },
      { jobId: indexJob.id },
    );

    return {
      jobId: indexJob.id,
      message: 'Reindex job has been queued successfully',
    };
  }
}
