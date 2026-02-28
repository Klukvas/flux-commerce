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
        findUnique: jest.fn(),
        findMany: jest.fn(),
        upsert: jest.fn(),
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
      expect(prisma.storeSettings.findUnique).not.toHaveBeenCalled();
    });

    it('should query DB and cache if not in Redis', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findUnique as jest.Mock).mockResolvedValue(mockSetting);

      const result = await service.get('store.name');
      expect(result).toEqual(mockSetting);
      expect(redis.set).toHaveBeenCalledWith(
        'settings:store.name',
        JSON.stringify(mockSetting),
        'EX',
        1800,
      );
    });

    it('should return null for missing key', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findUnique as jest.Mock).mockResolvedValue(null);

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
    it('should upsert, invalidate cache, and emit event', async () => {
      (prisma.storeSettings.upsert as jest.Mock).mockResolvedValue(mockSetting);

      const result = await service.set('store.name', 'New Store', 'store', true);
      expect(result).toEqual(mockSetting);
      expect(redis.del).toHaveBeenCalledWith('settings:store.name');
      expect(events.emit).toHaveBeenCalledWith('settings.updated', {
        key: 'store.name',
        value: 'New Store',
      });
    });
  });

  describe('delete', () => {
    it('should delete setting and invalidate cache', async () => {
      await service.delete('store.name');
      expect(prisma.storeSettings.deleteMany).toHaveBeenCalledWith({
        where: { key: 'store.name' },
      });
      expect(redis.del).toHaveBeenCalledWith('settings:store.name');
      expect(events.emit).toHaveBeenCalledWith('settings.updated', {
        key: 'store.name',
        value: null,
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
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should clamp limit to maximum of 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getAll(200);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        take: 100,
        orderBy: { key: 'asc' },
      });
    });

    it('should use custom limit when below 100', async () => {
      (prisma.storeSettings.findMany as jest.Mock).mockResolvedValue([]);

      await service.getAll(25);

      expect(prisma.storeSettings.findMany).toHaveBeenCalledWith({
        take: 25,
        orderBy: { key: 'asc' },
      });
    });
  });

  describe('set', () => {
    it('should use default group and isPublic when not provided', async () => {
      (prisma.storeSettings.upsert as jest.Mock).mockResolvedValue(mockSetting);

      await service.set('store.name', 'Value');

      expect(prisma.storeSettings.upsert).toHaveBeenCalledWith({
        where: { key: 'store.name' },
        create: { key: 'store.name', value: 'Value', group: 'general', isPublic: false },
        update: { value: 'Value', group: 'general', isPublic: false },
      });
    });
  });

  describe('get - not cached, not in DB', () => {
    it('should not cache when setting is not found in DB', async () => {
      redis.get.mockResolvedValue(null);
      (prisma.storeSettings.findUnique as jest.Mock).mockResolvedValue(null);

      await service.get('missing.key');

      expect(redis.set).not.toHaveBeenCalled();
    });
  });
});
