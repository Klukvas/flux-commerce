import { CryptoService } from './crypto.service';
import { AppConfigService } from '../config/config.service';

const VALID_KEY = 'a'.repeat(64); // 32 bytes hex
const ANOTHER_KEY = 'b'.repeat(64);

describe('CryptoService', () => {
  let service: CryptoService;
  let config: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    config = {
      get: jest.fn().mockReturnValue(VALID_KEY),
    } as unknown as jest.Mocked<AppConfigService>;

    service = new CryptoService(config);
  });

  it('should round-trip encrypt and decrypt a string', () => {
    const plaintext = 'hello world secret data';

    const encrypted = service.encrypt(plaintext);
    const decrypted = service.decrypt(encrypted);

    expect(decrypted).toBe(plaintext);
  });

  it('should fail decryption with a wrong key', () => {
    const anotherConfig = {
      get: jest.fn().mockReturnValue(ANOTHER_KEY),
    } as unknown as jest.Mocked<AppConfigService>;
    const otherService = new CryptoService(anotherConfig);

    const encrypted = service.encrypt('secret');

    expect(() => otherService.decrypt(encrypted)).toThrow();
  });

  it('should fail when ciphertext is tampered', () => {
    const encrypted = service.encrypt('some data');

    // Tamper with a byte in the auth tag region
    const tampered = Buffer.from(encrypted);
    tampered[14] ^= 0xff;

    expect(() => service.decrypt(tampered)).toThrow();
  });

  it('should round-trip an empty string', () => {
    const encrypted = service.encrypt('');
    const decrypted = service.decrypt(encrypted);

    expect(decrypted).toBe('');
  });

  it('should throw when input data is too short', () => {
    const tooShort = Buffer.alloc(10); // Less than IV_LENGTH (12) + AUTH_TAG_LENGTH (16) = 28

    expect(() => service.decrypt(tooShort)).toThrow('Invalid encrypted data: too short');
  });

  it('should throw when WEBHOOK_ENCRYPTION_KEY is not 32 bytes', () => {
    const badConfig = {
      get: jest.fn().mockReturnValue('aabb'), // only 2 bytes
    } as unknown as jest.Mocked<AppConfigService>;

    expect(() => new CryptoService(badConfig)).toThrow(
      'WEBHOOK_ENCRYPTION_KEY must be exactly 32 bytes (64 hex characters)',
    );
  });
});
