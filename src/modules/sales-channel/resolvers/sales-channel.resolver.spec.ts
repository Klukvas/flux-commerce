import { Test } from '@nestjs/testing';
import { SalesChannelResolver } from './sales-channel.resolver.js';
import { SalesChannelService } from '../services/sales-channel.service.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { SalesChannelError } from '../../../common/errors/sales-channel.error.js';

describe('SalesChannelResolver', () => {
  let resolver: SalesChannelResolver;
  let service: Record<string, jest.Mock>;

  const CHANNEL_ID = '00000000-0000-4000-a000-000000000001';
  const MISSING_ID = '00000000-0000-4000-a000-000000000099';

  const mockChannel = {
    id: CHANNEL_ID,
    name: 'Web Store',
    slug: 'web-store',
    description: 'Main store',
    defaultCurrencyCode: 'USD',
    defaultLocale: 'en-US',
    isActive: true,
    metadata: null,
    apiKeys: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    service = {
      findAll: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createApiKey: jest.fn(),
      revokeApiKey: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [SalesChannelResolver, { provide: SalesChannelService, useValue: service }],
    }).compile();

    resolver = module.get(SalesChannelResolver);
  });

  describe('salesChannels', () => {
    it('returns all channels', async () => {
      service.findAll.mockResolvedValue([mockChannel]);

      const result = await resolver.salesChannels();

      expect(result).toEqual([mockChannel]);
    });
  });

  describe('salesChannel', () => {
    it('returns channel by id', async () => {
      service.findById.mockResolvedValue(mockChannel);

      const result = await resolver.salesChannel(CHANNEL_ID);

      expect(result).toEqual(mockChannel);
    });

    it('returns null for non-existent channel', async () => {
      service.findById.mockResolvedValue(null);

      const result = await resolver.salesChannel(MISSING_ID);

      expect(result).toBeNull();
    });
  });

  describe('createSalesChannel', () => {
    it('creates channel with valid input', async () => {
      service.create.mockResolvedValue(mockChannel);

      const result = await resolver.createSalesChannel({
        name: 'Web Store',
        slug: 'web-store',
      });

      expect(result).toHaveProperty('salesChannel');
    });

    it('returns validation error for invalid slug', async () => {
      const result = await resolver.createSalesChannel({
        name: 'Web Store',
        slug: 'INVALID SLUG!',
      });

      expect(result).toHaveProperty('fields');
    });

    it('returns validation error from service', async () => {
      service.create.mockRejectedValue(
        new ValidationError([{ field: 'name', message: 'Duplicate' }]),
      );

      const result = await resolver.createSalesChannel({
        name: 'Web Store',
        slug: 'web-store',
      });

      expect(result).toHaveProperty('fields');
    });
  });

  describe('updateSalesChannel', () => {
    it('updates channel with valid input', async () => {
      service.update.mockResolvedValue({ ...mockChannel, name: 'Updated' });

      const result = await resolver.updateSalesChannel({
        id: CHANNEL_ID,
        name: 'Updated',
      });

      expect(result).toHaveProperty('salesChannel');
    });

    it('returns not found error', async () => {
      service.update.mockRejectedValue(new NotFoundError('SalesChannel', MISSING_ID));

      const result = await resolver.updateSalesChannel({
        id: MISSING_ID,
        name: 'Updated',
      });

      expect(result).toHaveProperty('entity', 'SalesChannel');
    });

    it('returns validation error for invalid id', async () => {
      const result = await resolver.updateSalesChannel({
        id: 'not-a-uuid',
        name: 'Updated',
      });

      expect(result).toHaveProperty('fields');
    });
  });

  describe('deleteSalesChannel', () => {
    it('deletes channel', async () => {
      service.delete.mockResolvedValue(mockChannel);

      const result = await resolver.deleteSalesChannel(CHANNEL_ID);

      expect(result).toHaveProperty('salesChannel');
    });

    it('returns not found error', async () => {
      service.delete.mockRejectedValue(new NotFoundError('SalesChannel', MISSING_ID));

      const result = await resolver.deleteSalesChannel(MISSING_ID);

      expect(result).toHaveProperty('entity', 'SalesChannel');
    });
  });

  describe('createSalesChannelApiKey', () => {
    it('creates API key', async () => {
      service.createApiKey.mockResolvedValue({
        apiKey: { id: 'key-1', keyPrefix: 'sc_pk_ab', isActive: true },
        rawKey: 'sc_pk_abc123',
      });

      const result = await resolver.createSalesChannelApiKey(CHANNEL_ID, 'Dev key');

      expect(result).toHaveProperty('result');
    });

    it('returns not found error', async () => {
      service.createApiKey.mockRejectedValue(new NotFoundError('SalesChannel', MISSING_ID));

      const result = await resolver.createSalesChannelApiKey(MISSING_ID);

      expect(result).toHaveProperty('entity', 'SalesChannel');
    });
  });

  describe('revokeSalesChannelApiKey', () => {
    it('revokes API key', async () => {
      service.revokeApiKey.mockResolvedValue({
        id: 'key-1',
        isActive: false,
      });

      const result = await resolver.revokeSalesChannelApiKey('key-1');

      expect(result).toHaveProperty('apiKey');
    });

    it('returns not found error', async () => {
      service.revokeApiKey.mockRejectedValue(new NotFoundError('SalesChannelApiKey', 'key-999'));

      const result = await resolver.revokeSalesChannelApiKey('key-999');

      expect(result).toHaveProperty('entity', 'SalesChannelApiKey');
    });

    it('returns sales channel error for already-revoked key', async () => {
      service.revokeApiKey.mockRejectedValue(new SalesChannelError('API key is already revoked'));

      const result = await resolver.revokeSalesChannelApiKey('key-1');

      expect(result).toHaveProperty('code', 'SALES_CHANNEL_ERROR');
    });
  });
});
