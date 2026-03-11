import { getPublicUrl } from '../storage';

const ORIGINAL_ENV = process.env;

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('getPublicUrl', () => {
  it('returns full URL from key', () => {
    process.env.NEXT_PUBLIC_STORAGE_URL = 'http://localhost:9000/efluxcom-media';

    expect(getPublicUrl('media/abc123.jpg')).toBe(
      'http://localhost:9000/efluxcom-media/media/abc123.jpg',
    );
  });

  it('works with Hetzner production URL', () => {
    process.env.NEXT_PUBLIC_STORAGE_URL =
      'https://efluxcom-media.fsn1.your-objectstorage.com';

    expect(getPublicUrl('media/photo.png')).toBe(
      'https://efluxcom-media.fsn1.your-objectstorage.com/media/photo.png',
    );
  });

  it('throws when NEXT_PUBLIC_STORAGE_URL is not set', () => {
    delete process.env.NEXT_PUBLIC_STORAGE_URL;

    expect(() => getPublicUrl('media/abc.jpg')).toThrow(
      'NEXT_PUBLIC_STORAGE_URL environment variable is not set',
    );
  });
});
