import { ContentPagesResolver } from './content-pages.resolver';
import { ContentPagesService } from '../services/content-pages.service';

describe('ContentPagesResolver', () => {
  let resolver: ContentPagesResolver;
  let contentPagesService: jest.Mocked<ContentPagesService>;

  const mockPage = {
    id: 'page-1',
    slug: 'about-us',
    title: 'About Us',
    body: '<p>We are a company.</p>',
    status: 'PUBLISHED',
    seoTitle: 'About Us',
    seoDescription: 'Learn about our company',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    contentPagesService = {
      findBySlug: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      publish: jest.fn(),
    } as unknown as jest.Mocked<ContentPagesService>;

    resolver = new ContentPagesResolver(contentPagesService);
  });

  // ── contentPage query ─────────────────────────────────────

  describe('contentPage', () => {
    it('returns page by slug', async () => {
      contentPagesService.findBySlug.mockResolvedValue(mockPage as never);

      const result = await resolver.contentPage('about-us');

      expect(contentPagesService.findBySlug).toHaveBeenCalledWith('about-us');
      expect(result).toEqual(mockPage);
    });

    it('returns null when page not found', async () => {
      contentPagesService.findBySlug.mockResolvedValue(null);

      const result = await resolver.contentPage('missing');

      expect(result).toBeNull();
    });
  });

  // ── contentPages query ────────────────────────────────────

  describe('contentPages', () => {
    it('returns paginated pages', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [mockPage],
        total: 1,
      } as never);

      const result = await resolver.contentPages(undefined, 1, 20);

      expect(contentPagesService.findAll).toHaveBeenCalledWith(undefined, 1, 20);
      expect(result.pages).toHaveLength(1);
      expect(result.pageInfo).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('passes status filter', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [],
        total: 0,
      } as never);

      await resolver.contentPages('DRAFT' as never, 1, 20);

      expect(contentPagesService.findAll).toHaveBeenCalledWith('DRAFT', 1, 20);
    });

    it('clamps page to minimum of 1', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [],
        total: 0,
      } as never);

      const result = await resolver.contentPages(undefined, 0, 20);

      expect(contentPagesService.findAll).toHaveBeenCalledWith(undefined, 1, 20);
      expect(result.pageInfo.page).toBe(1);
    });

    it('clamps limit to maximum of 100', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [],
        total: 0,
      } as never);

      const result = await resolver.contentPages(undefined, 1, 200);

      expect(contentPagesService.findAll).toHaveBeenCalledWith(undefined, 1, 100);
      expect(result.pageInfo.limit).toBe(100);
    });

    it('clamps limit to minimum of 1', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [],
        total: 0,
      } as never);

      const result = await resolver.contentPages(undefined, 1, 0);

      expect(contentPagesService.findAll).toHaveBeenCalledWith(undefined, 1, 1);
      expect(result.pageInfo.limit).toBe(1);
    });

    it('computes hasNextPage correctly', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: Array.from({ length: 10 }, (_, i) => ({ ...mockPage, id: `page-${i}` })),
        total: 25,
      } as never);

      const result = await resolver.contentPages(undefined, 1, 10);

      expect(result.pageInfo.hasNextPage).toBe(true);
      expect(result.pageInfo.hasPreviousPage).toBe(false);
    });

    it('computes hasPreviousPage correctly', async () => {
      contentPagesService.findAll.mockResolvedValue({
        pages: [mockPage],
        total: 25,
      } as never);

      const result = await resolver.contentPages(undefined, 3, 10);

      expect(result.pageInfo.hasPreviousPage).toBe(true);
    });
  });

  // ── createContentPage mutation ────────────────────────────

  describe('createContentPage', () => {
    it('returns created page on valid input', async () => {
      contentPagesService.create.mockResolvedValue(mockPage as never);

      const result = await resolver.createContentPage({
        slug: 'about-us',
        title: 'About Us',
        body: 'Content here',
      } as never);

      expect(contentPagesService.create).toHaveBeenCalled();
      expect(result).toEqual(mockPage);
    });

    it('throws error for empty slug', async () => {
      await expect(
        resolver.createContentPage({
          slug: '',
          title: 'About',
          body: 'Content',
        } as never),
      ).rejects.toThrow('Validation failed');

      expect(contentPagesService.create).not.toHaveBeenCalled();
    });

    it('throws error for invalid slug format', async () => {
      await expect(
        resolver.createContentPage({
          slug: 'Invalid Slug!',
          title: 'About',
          body: 'Content',
        } as never),
      ).rejects.toThrow('Validation failed');
    });

    it('throws error for empty title', async () => {
      await expect(
        resolver.createContentPage({
          slug: 'about-us',
          title: '',
          body: 'Content',
        } as never),
      ).rejects.toThrow('Validation failed');
    });

    it('throws error for empty body', async () => {
      await expect(
        resolver.createContentPage({
          slug: 'about-us',
          title: 'About',
          body: '',
        } as never),
      ).rejects.toThrow('Validation failed');
    });
  });

  // ── updateContentPage mutation ────────────────────────────

  describe('updateContentPage', () => {
    it('returns updated page on valid input', async () => {
      const updated = { ...mockPage, title: 'Updated Title' };
      contentPagesService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateContentPage('page-1', {
        title: 'Updated Title',
      } as never);

      expect(contentPagesService.update).toHaveBeenCalled();
      expect(result).toEqual(updated);
    });

    it('returns null when page not found', async () => {
      contentPagesService.update.mockResolvedValue(null);

      const result = await resolver.updateContentPage('missing', {
        title: 'Updated',
      } as never);

      expect(result).toBeNull();
    });

    it('throws error for invalid status', async () => {
      await expect(
        resolver.updateContentPage('page-1', {
          status: 'INVALID_STATUS',
        } as never),
      ).rejects.toThrow('Validation failed');

      expect(contentPagesService.update).not.toHaveBeenCalled();
    });

    it('accepts valid optional fields', async () => {
      contentPagesService.update.mockResolvedValue(mockPage as never);

      const result = await resolver.updateContentPage('page-1', {
        seoTitle: 'SEO Title',
        seoDescription: 'SEO Description',
        status: 'DRAFT',
      } as never);

      expect(contentPagesService.update).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  // ── deleteContentPage mutation ────────────────────────────

  describe('deleteContentPage', () => {
    it('returns true when page is deleted', async () => {
      contentPagesService.delete.mockResolvedValue(true);

      const result = await resolver.deleteContentPage('page-1');

      expect(contentPagesService.delete).toHaveBeenCalledWith('page-1');
      expect(result).toBe(true);
    });

    it('returns false when page does not exist', async () => {
      contentPagesService.delete.mockResolvedValue(false);

      const result = await resolver.deleteContentPage('missing');

      expect(result).toBe(false);
    });
  });

  // ── publishContentPage mutation ───────────────────────────

  describe('publishContentPage', () => {
    it('returns published page on success', async () => {
      const published = { ...mockPage, status: 'PUBLISHED' };
      contentPagesService.publish.mockResolvedValue(published as never);

      const result = await resolver.publishContentPage('page-1');

      expect(contentPagesService.publish).toHaveBeenCalledWith('page-1');
      expect(result).toEqual(published);
    });

    it('returns null when page not found', async () => {
      contentPagesService.publish.mockResolvedValue(null);

      const result = await resolver.publishContentPage('missing');

      expect(result).toBeNull();
    });
  });
});
