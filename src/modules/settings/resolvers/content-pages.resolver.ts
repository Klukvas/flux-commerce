import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { ContentPagesService } from '../services/content-pages.service.js';
import { ContentPageModel, ContentPageStatusGql } from '../models/content-page.model.js';
import { ContentPageConnection } from '../models/content-page-connection.model.js';
import {
  CreateContentPageInput,
  createContentPageSchema,
} from '../dto/create-content-page.input.js';
import {
  UpdateContentPageInput,
  updateContentPageSchema,
} from '../dto/update-content-page.input.js';

@Resolver(() => ContentPageModel)
export class ContentPagesResolver {
  constructor(private readonly contentPagesService: ContentPagesService) {}

  @Public()
  @Query(() => ContentPageModel, { nullable: true })
  async contentPage(@Args('slug') slug: string): Promise<ContentPageModel | null> {
    return this.contentPagesService.findBySlug(slug) as Promise<ContentPageModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => ContentPageConnection)
  async contentPages(
    @Args('status', { type: () => ContentPageStatusGql, nullable: true })
    status?: ContentPageStatusGql,
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page?: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit?: number,
  ): Promise<ContentPageConnection> {
    const actualPage = Math.max(1, page ?? 1);
    const actualLimit = Math.min(Math.max(1, limit ?? 20), 100);
    const result = await this.contentPagesService.findAll(
      status as unknown as import('@prisma/client').ContentPageStatus | undefined,
      actualPage,
      actualLimit,
    );

    return {
      pages: result.pages as unknown as ContentPageModel[],
      pageInfo: {
        total: result.total,
        page: actualPage,
        limit: actualLimit,
        hasNextPage: actualPage * actualLimit < result.total,
        hasPreviousPage: actualPage > 1,
      },
    };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ContentPageModel)
  async createContentPage(@Args('input') input: CreateContentPageInput): Promise<ContentPageModel> {
    const validation = createContentPageSchema.safeParse(input);
    if (!validation.success) {
      const message = validation.error.issues.map((i) => i.message).join(', ');
      throw new Error(`Validation failed: ${message}`);
    }

    return this.contentPagesService.create(validation.data) as Promise<ContentPageModel>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ContentPageModel, { nullable: true })
  async updateContentPage(
    @Args('id') id: string,
    @Args('input') input: UpdateContentPageInput,
  ): Promise<ContentPageModel | null> {
    const validation = updateContentPageSchema.safeParse(input);
    if (!validation.success) {
      const message = validation.error.issues.map((i) => i.message).join(', ');
      throw new Error(`Validation failed: ${message}`);
    }

    return this.contentPagesService.update(id, validation.data) as Promise<ContentPageModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => Boolean)
  async deleteContentPage(@Args('id') id: string): Promise<boolean> {
    return this.contentPagesService.delete(id);
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ContentPageModel, { nullable: true })
  async publishContentPage(@Args('id') id: string): Promise<ContentPageModel | null> {
    return this.contentPagesService.publish(id) as Promise<ContentPageModel | null>;
  }
}
