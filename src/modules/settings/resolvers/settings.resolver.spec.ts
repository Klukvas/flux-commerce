import { SettingsResolver } from './settings.resolver';
import { SettingsService } from '../services/settings.service';

describe('SettingsResolver', () => {
  let resolver: SettingsResolver;
  let settingsService: jest.Mocked<SettingsService>;

  const mockSetting = {
    id: 'set-1',
    key: 'store.name',
    value: 'My Store',
    group: 'general',
    isPublic: true,
  };

  beforeEach(() => {
    settingsService = {
      getPublic: jest.fn(),
      getAll: jest.fn(),
      getByGroup: jest.fn(),
      set: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<SettingsService>;

    resolver = new SettingsResolver(settingsService);
  });

  // ── publicSettings query ──────────────────────────────────

  describe('publicSettings', () => {
    it('returns public settings', async () => {
      settingsService.getPublic.mockResolvedValue([mockSetting as never]);

      const result = await resolver.publicSettings();

      expect(settingsService.getPublic).toHaveBeenCalled();
      expect(result).toEqual([mockSetting]);
    });

    it('returns empty array when no public settings exist', async () => {
      settingsService.getPublic.mockResolvedValue([]);

      const result = await resolver.publicSettings();

      expect(result).toEqual([]);
    });
  });

  // ── allSettings query ─────────────────────────────────────

  describe('allSettings', () => {
    it('returns all settings with default limit', async () => {
      settingsService.getAll.mockResolvedValue([mockSetting as never]);

      const result = await resolver.allSettings(100);

      expect(settingsService.getAll).toHaveBeenCalledWith(100, undefined);
      expect(result).toEqual([mockSetting]);
    });

    it('passes custom limit', async () => {
      settingsService.getAll.mockResolvedValue([]);

      await resolver.allSettings(50);

      expect(settingsService.getAll).toHaveBeenCalledWith(50, undefined);
    });

    it('uses default limit when undefined', async () => {
      settingsService.getAll.mockResolvedValue([]);

      await resolver.allSettings(undefined);

      expect(settingsService.getAll).toHaveBeenCalledWith(100, undefined);
    });
  });

  // ── settingsByGroup query ─────────────────────────────────

  describe('settingsByGroup', () => {
    it('returns settings for a specific group', async () => {
      settingsService.getByGroup.mockResolvedValue([mockSetting as never]);

      const result = await resolver.settingsByGroup('general', 100);

      expect(settingsService.getByGroup).toHaveBeenCalledWith('general', 100, undefined);
      expect(result).toEqual([mockSetting]);
    });

    it('uses default limit when undefined', async () => {
      settingsService.getByGroup.mockResolvedValue([]);

      await resolver.settingsByGroup('payment', undefined);

      expect(settingsService.getByGroup).toHaveBeenCalledWith('payment', 100, undefined);
    });
  });

  // ── updateSetting mutation ────────────────────────────────

  describe('updateSetting', () => {
    it('returns updated setting on valid input', async () => {
      settingsService.set.mockResolvedValue(mockSetting as never);

      const result = await resolver.updateSetting({
        key: 'store.name',
        value: 'My Store',
        group: 'general',
        isPublic: true,
      } as never);

      expect(settingsService.set).toHaveBeenCalledWith(
        'store.name',
        'My Store',
        'general',
        true,
        undefined,
      );
      expect(result).toEqual(mockSetting);
    });

    it('uses default group and isPublic when not provided', async () => {
      settingsService.set.mockResolvedValue(mockSetting as never);

      await resolver.updateSetting({
        key: 'store.name',
        value: 'Test',
      } as never);

      expect(settingsService.set).toHaveBeenCalledWith(
        'store.name',
        'Test',
        'general',
        false,
        undefined,
      );
    });

    it('throws error for empty key', async () => {
      await expect(
        resolver.updateSetting({
          key: '',
          value: 'test',
        } as never),
      ).rejects.toThrow('Validation failed');

      expect(settingsService.set).not.toHaveBeenCalled();
    });
  });

  // ── deleteSetting mutation ────────────────────────────────

  describe('deleteSetting', () => {
    it('returns true after deleting', async () => {
      settingsService.delete.mockResolvedValue(undefined);

      const result = await resolver.deleteSetting('store.name');

      expect(settingsService.delete).toHaveBeenCalledWith('store.name', undefined);
      expect(result).toBe(true);
    });
  });
});
