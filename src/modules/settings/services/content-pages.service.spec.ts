import { ContentPagesService } from './content-pages.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('ContentPagesService', () => {
  let service: ContentPagesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockPage = {
    id: 'page-1',
    slug: 'about-us',
    title: 'About Us',
    body: '<p>About us content</p>',
    status: 'PUBLISHED' as const,
    seoTitle: 'About Us | Store',
    seoDescription: 'Learn about us',
    publishedAt: new Date(),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      contentPage: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new ContentPagesService(prisma);
  });

  describe('findBySlug', () => {
    it('should return published page by slug', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(mockPage);

      const result = await service.findBySlug('about-us');
      expect(result).toEqual(mockPage);
      expect(prisma.contentPage.findFirst).toHaveBeenCalledWith({
        where: { slug: 'about-us', status: 'PUBLISHED', deletedAt: null },
      });
    });

    it('should return null for non-existent slug', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findBySlug('missing');
      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      (prisma.contentPage.findMany as jest.Mock).mockResolvedValue([mockPage]);
      (prisma.contentPage.count as jest.Mock).mockResolvedValue(1);

      const result = await service.findAll(undefined, 1, 20);
      expect(result.pages).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by status', async () => {
      (prisma.contentPage.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.contentPage.count as jest.Mock).mockResolvedValue(0);

      await service.findAll('DRAFT', 1, 20);
      expect(prisma.contentPage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null, status: 'DRAFT' },
        }),
      );
    });
  });

  describe('create', () => {
    it('should create a content page', async () => {
      (prisma.contentPage.create as jest.Mock).mockResolvedValue(mockPage);

      const result = await service.create({
        slug: 'about-us',
        title: 'About Us',
        body: '<p>Content</p>',
      });

      expect(result).toEqual(mockPage);
      expect(prisma.contentPage.create).toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should soft delete a page', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(mockPage);
      (prisma.contentPage.update as jest.Mock).mockResolvedValue({
        ...mockPage,
        deletedAt: new Date(),
      });

      const result = await service.delete('page-1');
      expect(result).toBe(true);
      expect(prisma.contentPage.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'page-1' },
          data: { deletedAt: expect.any(Date) },
        }),
      );
    });

    it('should return false for non-existent page', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing-id');
      expect(result).toBe(false);
    });
  });

  describe('publish', () => {
    it('should set status to PUBLISHED and set publishedAt', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(mockPage);
      (prisma.contentPage.update as jest.Mock).mockResolvedValue({
        ...mockPage,
        status: 'PUBLISHED',
        publishedAt: new Date(),
      });

      const result = await service.publish('page-1');
      expect(result).not.toBeNull();
      expect(prisma.contentPage.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'PUBLISHED', publishedAt: expect.any(Date) },
        }),
      );
    });

    it('should return null for non-existent page', async () => {
      (prisma.contentPage.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.publish('missing-id');
      expect(result).toBeNull();
    });
  });
});
