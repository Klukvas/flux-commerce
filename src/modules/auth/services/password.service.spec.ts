import { PasswordService } from './password.service';
import { AppConfigService } from '../../../common/config/config.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(() => {
    const mockConfig = {
      get: jest.fn().mockReturnValue(4), // low rounds for fast tests
    } as unknown as AppConfigService;

    service = new PasswordService(mockConfig);
  });

  describe('hash', () => {
    it('should produce a valid bcrypt hash', async () => {
      const hash = await service.hash('password123');
      expect(hash).toBeDefined();
      expect(hash).toMatch(/^\$2[aby]?\$/);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should produce different hashes for the same input', async () => {
      const hash1 = await service.hash('password123');
      const hash2 = await service.hash('password123');
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('verify', () => {
    it('should return true for matching password', async () => {
      const hash = await service.hash('correctPassword');
      const result = await service.verify('correctPassword', hash);
      expect(result).toBe(true);
    });

    it('should return false for wrong password', async () => {
      const hash = await service.hash('correctPassword');
      const result = await service.verify('wrongPassword', hash);
      expect(result).toBe(false);
    });

    it('should return false for empty password', async () => {
      const hash = await service.hash('correctPassword');
      const result = await service.verify('', hash);
      expect(result).toBe(false);
    });
  });
});
