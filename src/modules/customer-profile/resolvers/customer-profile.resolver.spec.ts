import { CustomerProfileResolver } from './customer-profile.resolver';
import { CustomerProfileService } from '../services/customer-profile.service';
import { CustomerAddressesService } from '../services/customer-addresses.service';
import { CustomerPreferencesService } from '../services/customer-preferences.service';
import type { AuthenticatedUser } from '../../auth/types/jwt-payload.type';

describe('CustomerProfileResolver', () => {
  let resolver: CustomerProfileResolver;
  let profileService: jest.Mocked<CustomerProfileService>;
  let addressesService: jest.Mocked<CustomerAddressesService>;
  let preferencesService: jest.Mocked<CustomerPreferencesService>;

  const mockUser: AuthenticatedUser = {
    id: 'cust-1',
    type: 'customer',
  } as AuthenticatedUser;

  const mockProfile = {
    id: 'cust-1',
    email: 'john@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: '+1234567890',
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  const mockAddress = {
    id: 'addr-1',
    customerId: 'cust-1',
    label: 'Home',
    firstName: 'John',
    lastName: 'Doe',
    line1: '123 Main St',
    city: 'Anytown',
    postalCode: '12345',
    countryCode: 'US',
    isDefaultShipping: true,
    isDefaultBilling: false,
  };

  const mockPreferences = {
    id: 'pref-1',
    customerId: 'cust-1',
    locale: 'en-US',
    currencyCode: 'USD',
    marketingOptIn: false,
    preferencesJson: {},
  };

  beforeEach(() => {
    profileService = {
      getProfile: jest.fn(),
      updateProfile: jest.fn(),
    } as unknown as jest.Mocked<CustomerProfileService>;

    addressesService = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<CustomerAddressesService>;

    preferencesService = {
      get: jest.fn(),
      upsert: jest.fn(),
    } as unknown as jest.Mocked<CustomerPreferencesService>;

    resolver = new CustomerProfileResolver(
      profileService,
      addressesService,
      preferencesService,
    );
  });

  // ── me query ──────────────────────────────────────────────

  describe('me', () => {
    it('returns customer profile for authenticated user', async () => {
      profileService.getProfile.mockResolvedValue(mockProfile as never);

      const result = await resolver.me(mockUser);

      expect(profileService.getProfile).toHaveBeenCalledWith('cust-1');
      expect(result).toEqual(mockProfile);
    });

    it('returns null when profile is not found', async () => {
      profileService.getProfile.mockResolvedValue(null);

      const result = await resolver.me(mockUser);

      expect(result).toBeNull();
    });
  });

  // ── updateMyProfile ───────────────────────────────────────

  describe('updateMyProfile', () => {
    it('returns updated profile on valid input', async () => {
      const updated = { ...mockProfile, firstName: 'Jane' };
      profileService.updateProfile.mockResolvedValue(updated as never);

      const result = await resolver.updateMyProfile(
        mockUser,
        { firstName: 'Jane' } as never,
      );

      expect(profileService.updateProfile).toHaveBeenCalledWith(
        'cust-1',
        expect.objectContaining({ firstName: 'Jane' }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          profile: expect.objectContaining({ firstName: 'Jane' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      profileService.updateProfile.mockResolvedValue(null);

      const result = await resolver.updateMyProfile(
        mockUser,
        { firstName: 'Jane' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Profile not found',
          code: 'NOT_FOUND',
          entity: 'Customer',
          entityId: 'cust-1',
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid phone number', async () => {
      const result = await resolver.updateMyProfile(
        mockUser,
        { phone: 'not-a-phone' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'phone' }),
          ]),
        }),
      );
      expect(profileService.updateProfile).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for firstName that is too long', async () => {
      const result = await resolver.updateMyProfile(
        mockUser,
        { firstName: 'A'.repeat(101) } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'firstName' }),
          ]),
        }),
      );
    });

    it('accepts valid phone number format', async () => {
      profileService.updateProfile.mockResolvedValue(mockProfile as never);

      const result = await resolver.updateMyProfile(
        mockUser,
        { phone: '+1234567890' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          profile: expect.objectContaining({ id: 'cust-1' }),
        }),
      );
    });
  });

  // ── myAddresses query ─────────────────────────────────────

  describe('myAddresses', () => {
    it('returns all addresses for the authenticated user', async () => {
      addressesService.findAll.mockResolvedValue([mockAddress] as never);

      const result = await resolver.myAddresses(mockUser);

      expect(addressesService.findAll).toHaveBeenCalledWith('cust-1');
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockAddress);
    });

    it('returns empty array when no addresses exist', async () => {
      addressesService.findAll.mockResolvedValue([]);

      const result = await resolver.myAddresses(mockUser);

      expect(result).toEqual([]);
    });
  });

  // ── addAddress ────────────────────────────────────────────

  describe('addAddress', () => {
    const validInput = {
      firstName: 'John',
      lastName: 'Doe',
      line1: '123 Main St',
      city: 'Anytown',
      postalCode: '12345',
      countryCode: 'US',
    };

    it('returns created address on valid input', async () => {
      addressesService.create.mockResolvedValue(mockAddress as never);

      const result = await resolver.addAddress(mockUser, validInput as never);

      expect(addressesService.create).toHaveBeenCalledWith(
        'cust-1',
        expect.objectContaining({
          firstName: 'John',
          countryCode: 'US',
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          address: expect.objectContaining({ id: 'addr-1' }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for missing firstName', async () => {
      const result = await resolver.addAddress(
        mockUser,
        { ...validInput, firstName: '' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'firstName' }),
          ]),
        }),
      );
      expect(addressesService.create).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for invalid country code', async () => {
      const result = await resolver.addAddress(
        mockUser,
        { ...validInput, countryCode: 'USA' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'countryCode' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid phone format', async () => {
      const result = await resolver.addAddress(
        mockUser,
        { ...validInput, phone: 'abc' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'phone' }),
          ]),
        }),
      );
    });

    it('accepts optional fields', async () => {
      addressesService.create.mockResolvedValue(mockAddress as never);

      const result = await resolver.addAddress(
        mockUser,
        {
          ...validInput,
          label: 'Work',
          company: 'ACME Inc',
          line2: 'Suite 100',
          state: 'CA',
          isDefaultShipping: true,
          isDefaultBilling: false,
        } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          address: expect.objectContaining({ id: 'addr-1' }),
        }),
      );
    });
  });

  // ── updateAddress ─────────────────────────────────────────

  describe('updateAddress', () => {
    it('returns updated address on valid input', async () => {
      const updated = { ...mockAddress, firstName: 'Jane' };
      addressesService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateAddress(
        mockUser,
        'addr-1',
        { firstName: 'Jane' } as never,
      );

      expect(addressesService.update).toHaveBeenCalledWith(
        'addr-1',
        'cust-1',
        expect.objectContaining({ firstName: 'Jane' }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          address: expect.objectContaining({ firstName: 'Jane' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      addressesService.update.mockResolvedValue(null);

      const result = await resolver.updateAddress(
        mockUser,
        'missing-addr',
        { firstName: 'Jane' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Address not found',
          code: 'NOT_FOUND',
          entity: 'CustomerAddress',
          entityId: 'missing-addr',
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid country code in update', async () => {
      const result = await resolver.updateAddress(
        mockUser,
        'addr-1',
        { countryCode: 'XYZ' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'countryCode' }),
          ]),
        }),
      );
      expect(addressesService.update).not.toHaveBeenCalled();
    });
  });

  // ── deleteAddress ─────────────────────────────────────────

  describe('deleteAddress', () => {
    it('returns success when address is deleted', async () => {
      addressesService.delete.mockResolvedValue(true);

      const result = await resolver.deleteAddress(mockUser, 'addr-1');

      expect(addressesService.delete).toHaveBeenCalledWith('addr-1', 'cust-1');
      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when service returns false', async () => {
      addressesService.delete.mockResolvedValue(false as never);

      const result = await resolver.deleteAddress(mockUser, 'missing-addr');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Address not found',
          code: 'NOT_FOUND',
          entity: 'CustomerAddress',
          entityId: 'missing-addr',
        }),
      );
    });
  });

  // ── myPreferences query ───────────────────────────────────

  describe('myPreferences', () => {
    it('returns preferences for authenticated user', async () => {
      preferencesService.get.mockResolvedValue(mockPreferences as never);

      const result = await resolver.myPreferences(mockUser);

      expect(preferencesService.get).toHaveBeenCalledWith('cust-1');
      expect(result).toEqual(mockPreferences);
    });

    it('returns null when no preferences exist', async () => {
      preferencesService.get.mockResolvedValue(null);

      const result = await resolver.myPreferences(mockUser);

      expect(result).toBeNull();
    });
  });

  // ── updateMyPreferences ───────────────────────────────────

  describe('updateMyPreferences', () => {
    it('returns updated preferences on valid input', async () => {
      const updated = { ...mockPreferences, locale: 'de-DE' };
      preferencesService.upsert.mockResolvedValue(updated as never);

      const result = await resolver.updateMyPreferences(
        mockUser,
        { locale: 'de-DE' } as never,
      );

      expect(preferencesService.upsert).toHaveBeenCalledWith(
        'cust-1',
        expect.objectContaining({ locale: 'de-DE' }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          preferences: expect.objectContaining({ locale: 'de-DE' }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid currency code', async () => {
      const result = await resolver.updateMyPreferences(
        mockUser,
        { currencyCode: 'US' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'currencyCode' }),
          ]),
        }),
      );
      expect(preferencesService.upsert).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for locale that is too short', async () => {
      const result = await resolver.updateMyPreferences(
        mockUser,
        { locale: 'x' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'locale' }),
          ]),
        }),
      );
    });

    it('accepts valid preferences with all fields', async () => {
      preferencesService.upsert.mockResolvedValue(mockPreferences as never);

      const result = await resolver.updateMyPreferences(
        mockUser,
        {
          locale: 'en-US',
          currencyCode: 'EUR',
          marketingOptIn: true,
          preferencesJson: { theme: 'dark' },
        } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          preferences: expect.objectContaining({ id: 'pref-1' }),
        }),
      );
    });
  });
});
