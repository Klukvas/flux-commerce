import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CustomerOnlyGuard } from '../../../common/guards/customer-only.guard.js';
import type { AuthenticatedUser } from '../../auth/types/jwt-payload.type.js';
import { CustomerProfileModel } from '../models/customer-profile.model.js';
import { CustomerAddressModel } from '../models/customer-address.model.js';
import { CustomerPreferenceModel } from '../models/customer-preference.model.js';
import {
  UpdateProfilePayload,
  AddAddressPayload,
  UpdateAddressPayload,
  DeleteAddressPayload,
  UpdatePreferencesPayload,
} from '../models/customer-profile-payloads.model.js';
import { UpdateProfileInput, updateProfileSchema } from '../dto/update-profile.input.js';
import { CreateAddressInput, createAddressSchema } from '../dto/create-address.input.js';
import { UpdateAddressInput, updateAddressSchema } from '../dto/update-address.input.js';
import {
  UpdatePreferencesInput,
  updatePreferencesSchema,
} from '../dto/update-preferences.input.js';
import { CustomerProfileService } from '../services/customer-profile.service.js';
import { CustomerAddressesService } from '../services/customer-addresses.service.js';
import { CustomerPreferencesService } from '../services/customer-preferences.service.js';

@UseGuards(CustomerOnlyGuard)
@Resolver(() => CustomerProfileModel)
export class CustomerProfileResolver {
  constructor(
    private readonly profileService: CustomerProfileService,
    private readonly addressesService: CustomerAddressesService,
    private readonly preferencesService: CustomerPreferencesService,
  ) {}

  @Query(() => CustomerProfileModel, { nullable: true })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<CustomerProfileModel | null> {
    return this.profileService.getProfile(user.id) as Promise<CustomerProfileModel | null>;
  }

  @Mutation(() => UpdateProfilePayload)
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: UpdateProfileInput,
  ): Promise<typeof UpdateProfilePayload> {
    const validation = updateProfileSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.profileService.updateProfile(user.id, validation.data);
    if (!result) {
      return {
        message: 'Profile not found',
        code: 'NOT_FOUND',
        entity: 'Customer',
        entityId: user.id,
      };
    }

    return { profile: result as unknown as CustomerProfileModel };
  }

  @Query(() => [CustomerAddressModel])
  async myAddresses(@CurrentUser() user: AuthenticatedUser): Promise<CustomerAddressModel[]> {
    return this.addressesService.findAll(user.id) as Promise<CustomerAddressModel[]>;
  }

  @Mutation(() => AddAddressPayload)
  async addAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: CreateAddressInput,
  ): Promise<typeof AddAddressPayload> {
    const validation = createAddressSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const address = await this.addressesService.create(user.id, validation.data);
    return { address: address as unknown as CustomerAddressModel };
  }

  @Mutation(() => UpdateAddressPayload)
  async updateAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Args('id') id: string,
    @Args('input') input: UpdateAddressInput,
  ): Promise<typeof UpdateAddressPayload> {
    const validation = updateAddressSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.addressesService.update(id, user.id, validation.data);
    if (!result) {
      return {
        message: 'Address not found',
        code: 'NOT_FOUND',
        entity: 'CustomerAddress',
        entityId: id,
      };
    }

    return { address: result as unknown as CustomerAddressModel };
  }

  @Mutation(() => DeleteAddressPayload)
  async deleteAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Args('id') id: string,
  ): Promise<typeof DeleteAddressPayload> {
    const result = await this.addressesService.delete(id, user.id);
    if (!result) {
      return {
        message: 'Address not found',
        code: 'NOT_FOUND',
        entity: 'CustomerAddress',
        entityId: id,
      };
    }
    return { success: true };
  }

  @Query(() => CustomerPreferenceModel, { nullable: true })
  async myPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CustomerPreferenceModel | null> {
    return this.preferencesService.get(user.id) as Promise<CustomerPreferenceModel | null>;
  }

  @Mutation(() => UpdatePreferencesPayload)
  async updateMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: UpdatePreferencesInput,
  ): Promise<typeof UpdatePreferencesPayload> {
    const validation = updatePreferencesSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const preferences = await this.preferencesService.upsert(user.id, validation.data);
    return { preferences: preferences as unknown as CustomerPreferenceModel };
  }
}
