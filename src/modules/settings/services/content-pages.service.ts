import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { ContentPage, ContentPageStatus } from '@prisma/client';

export interface CreateContentPageInput {
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly status?: ContentPageStatus;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export interface UpdateContentPageInput {
  readonly title?: string;
  readonly body?: string;
  readonly status?: ContentPageStatus;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export interface PaginatedContentPages {
  readonly pages: readonly ContentPage[];
  readonly total: number;
}

@Injectable()
export class ContentPagesService {
  private readonly logger = new Logger(ContentPagesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findBySlug(slug: string): Promise<ContentPage | null> {
    return this.prisma.contentPage.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
    });
  }

  async findAll(
    status?: ContentPageStatus,
    page: number = 1,
    limit: number = 20,
  ): Promise<PaginatedContentPages> {
    const where = {
      deletedAt: null,
      ...(status && { status }),
    };

    const [pages, total] = await Promise.all([
      this.prisma.contentPage.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.contentPage.count({ where }),
    ]);

    return { pages, total };
  }

  async create(input: CreateContentPageInput): Promise<ContentPage> {
    return this.prisma.contentPage.create({
      data: {
        slug: input.slug,
        title: input.title,
        body: input.body,
        status: input.status ?? 'DRAFT',
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
      },
    });
  }

  async update(id: string, input: UpdateContentPageInput): Promise<ContentPage | null> {
    const existing = await this.prisma.contentPage.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) return null;

    return this.prisma.contentPage.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.body !== undefined && { body: input.body }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.seoTitle !== undefined && { seoTitle: input.seoTitle }),
        ...(input.seoDescription !== undefined && { seoDescription: input.seoDescription }),
      },
    });
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.contentPage.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) return false;

    await this.prisma.contentPage.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return true;
  }

  async publish(id: string): Promise<ContentPage | null> {
    const existing = await this.prisma.contentPage.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) return null;

    return this.prisma.contentPage.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });
  }
}
