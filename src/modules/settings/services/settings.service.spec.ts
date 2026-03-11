import { EventEmitter2 } from '@nestjs/event-emitter';
import { SettingsService } from './settings.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { RedisService } from '../../../common/redis/redis.service';

describe('SettingsService', () => {
  let service: SettingsService;
  let prisma: jest.Mocked<PrismaService>;
  let redis: jest.Mocked<RedisService>;
  let events: jest.Mocked<EventEmitter2>;

  const mockSetting = {
    id: 'setting-1',
    key: 'store.name',
    value: 'Test Store',
    group: 'store',
    isPublic: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      storeSettings: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    redis = {
      get: jest.fn(),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<RedisService>;

    events = {
      emit: jest.fn(),
    } as unknown as jest.Mocked<EventEmitter2>;

    service = new SettingsService(prisma, redis, events);
  });

  describe('get', () => {
    it('should return cached value if available', async () => {
      redis.get.mockResolvedValue(JSON.stringify(mockSetting));

      const result = await service.get('store.name');
      expect(result).toEqual(
        expect.objectContaining({
          id: 'setting-1',
          key: 'store.name',
          value: 'Test Store',
          group: 'store',
          isPublic: true,
        }),
      );
      expect(prisma.storeSettings.findFirst).not.toHaveBeenCalled();
    });

    it('should query DB and cache if not in Redis', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(mockSetting);

      const result = await service.get('store.name');
      expect(result).toEqual(mockSetting);
      expect(prisma.storeSettings.findFirst).toHaveBeenCalledWith({
        where: { key: 'store.name', salesChannelId: null },
      });
      expect(redis.set).toHaveBeenCalledWith(
        'settings:store.name',
        JSON.stringify(mockSetting),
        'EX',
        1800,
      );
    });

    it('should return null for missing key', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.get('missing.key');
      expect(result).toBeNull();
    });
  });

  describe('getPublic', () => {
    it('should query only public settings', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([mockSetting]);

      const result = await service.getPublic();
      expect(result).toEqual([mockSetting]);
      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: { isPublic: true },
        take: 100,
        orderBy: { key: 'asc' },
      });
    });
  });

  describe('set', () => {
    it('should create, invalidate cache, and emit event when no existing setting', async () => {
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.storeSettings.create as jest.Mock).mockResolvedValue(mockSetting);

      const result = await service.set('store.name', 'New Store', 'store', true);
      expect(result).toEqual(mockSetting);
      expect(prisma.storeSettings.findFirst).toHaveBeenCalledWith({
        where: { key: 'store.name', salesChannelId: null },
      });
      expect(prisma.storeSettings.create).toHaveBeenCalledWith({
        data: { key: 'store.name', value: 'New Store', group: 'store', isPublic: true, salesChannelId: null },
      });
      expect(redis.del).toHaveBeenCalledWith('settings:store.name');
      expect(events.emit).toHaveBeenCalledWith('settings.updated', {
        key: 'store.name',
        value: 'New Store',
        channelId: undefined,
      });
    });

    it('should update, invalidate cache, and emit event when existing setting found', async () => {
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(mockSetting);
      (prisma.storeSettings.update as jest.Mock).mockResolvedValue(mockSetting);

      const result = await service.set('store.name', 'New Store', 'store', true);
      expect(result).toEqual(mockSetting);
      expect(prisma.storeSettings.update).toHaveBeenCalledWith({
        where: { id: mockSetting.id },
        data: { value: 'New Store', group: 'store', isPublic: true },
      });
      expect(redis.del).toHaveBeenCalledWith('settings:store.name');
      expect(events.emit).toHaveBeenCalledWith('settings.updated', {
        key: 'store.name',
        value: 'New Store',
        channelId: undefined,
      });
    });
  });

  describe('delete', () => {
    it('should delete setting and invalidate cache', async () => {
      await service.delete('store.name');
      expect(prisma.storeSettings.deleteMany).toHaveBeenCalledWith({
        where: { key: 'store.name', salesChannelId: null },
      });
      expect(redis.del).toHaveBeenCalledWith('settings:store.name');
      expect(events.emit).toHaveBeenCalledWith('settings.updated', {
        key: 'store.name',
        value: null,
        channelId: undefined,
      });
    });
  });

  describe('getByGroup', () => {
    it('should filter by group', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([mockSetting]);

      const result = await service.getByGroup('store');
      expect(result).toEqual([mockSetting]);
      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: { group: 'store' },
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should clamp limit to maximum of 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getByGroup('store', 200);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: { group: 'store' },
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should use custom limit when below 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getByGroup('store', 50);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: { group: 'store' },
        take: 50,
        orderBy: { key: 'asc' },
      });
    });
  });

  describe('getAll', () => {
    it('should return all settings with default limit', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([mockSetting]);

      const result = await service.getAll();

      expect(result).toEqual([mockSetting]);
      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: {},
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should clamp limit to maximum of 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getAll(200);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: {},
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should use custom limit when below 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getAll(25);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        where: {},
        take: 25,
        orderBy: { key: 'asc' },
      });
    });
  });

  describe('set - default parameters', () => {
    it('should use default group and isPublic when not provided', async () => {
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.storeSettings.create as jest.Mock).mockResolvedValue(mockSetting);

      await service.set('store.name', 'Value');

      expect(prisma.storeSettings.findFirst).toHaveBeenCalledWith({
        where: { key: 'store.name', salesChannelId: null },
      });
      expect(prisma.storeSettings.create).toHaveBeenCalledWith({
        data: { key: 'store.name', value: 'Value', group: 'general', isPublic: false, salesChannelId: null },
      });
    });
  });

  describe('get - not cached, not in DB', () => {
    it('should not cache when setting is not found in DB', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findFirst as jest.Mock).mockResolvedValue(null);

      await service.get('missing.key');

      expect(redis.set).not.toHaveBeenCalled();
    });
  });
});
