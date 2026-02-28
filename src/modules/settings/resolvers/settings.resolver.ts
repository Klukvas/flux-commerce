import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { SettingsService } from '../services/settings.service.js';
import { StoreSettingModel } from '../models/store-setting.model.js';
import { UpdateSettingInput, updateSettingSchema } from '../dto/update-setting.input.js';

@Resolver(() => StoreSettingModel)
export class SettingsResolver {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Query(() => [StoreSettingModel])
  async publicSettings(): Promise<StoreSettingModel[]> {
    const settings = await this.settingsService.getPublic();
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => [StoreSettingModel])
  async allSettings(
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 100 }) limit?: number,
  ): Promise<StoreSettingModel[]> {
    const settings = await this.settingsService.getAll(limit ?? 100);
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => [StoreSettingModel])
  async settingsByGroup(
    @Args('group') group: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 100 }) limit?: number,
  ): Promise<StoreSettingModel[]> {
    const settings = await this.settingsService.getByGroup(group, limit ?? 100);
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => StoreSettingModel)
  async updateSetting(@Args('input') input: UpdateSettingInput): Promise<StoreSettingModel> {
    const validation = updateSettingSchema.safeParse(input);
    if (!validation.success) {
      const message = validation.error.issues.map((i) => i.message).join(', ');
      throw new Error(`Validation failed: ${message}`);
    }

    const setting = await this.settingsService.set(
      validation.data.key,
      validation.data.value,
      validation.data.group ?? 'general',
      validation.data.isPublic ?? false,
    );
    return setting as StoreSettingModel;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => Boolean)
  async deleteSetting(@Args('key') key: string): Promise<boolean> {
    await this.settingsService.delete(key);
    return true;
  }
}
