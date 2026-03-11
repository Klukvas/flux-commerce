import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { SettingsService } from '../services/settings.service.js';
import { StoreSettingModel } from '../models/store-setting.model.js';
import { UpdateSettingInput, updateSettingSchema } from '../dto/update-setting.input.js';

@Resolver(() => StoreSettingModel)
export class SettingsResolver {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Query(() => [StoreSettingModel])
  async publicSettings(
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<StoreSettingModel[]> {
    const settings = await this.settingsService.getPublic(channel?.id);
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => [StoreSettingModel])
  async allSettings(
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 100 }) limit?: number,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<StoreSettingModel[]> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    const settings = await this.settingsService.getAll(limit ?? 100, channelId);
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => [StoreSettingModel])
  async settingsByGroup(
    @Args('group') group: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 100 }) limit?: number,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<StoreSettingModel[]> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    const settings = await this.settingsService.getByGroup(group, limit ?? 100, channelId);
    return settings as StoreSettingModel[];
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => StoreSettingModel)
  async updateSetting(
    @Args('input') input: UpdateSettingInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<StoreSettingModel> {
    const validation = updateSettingSchema.safeParse(input);
    if (!validation.success) {
      const message = validation.error.issues.map((i) => i.message).join(', ');
      throw new Error(`Validation failed: ${message}`);
    }

    const channelId = getEffectiveChannelId(user, channel?.id);
    const setting = await this.settingsService.set(
      validation.data.key,
      validation.data.value,
      validation.data.group ?? 'general',
      validation.data.isPublic ?? false,
      channelId,
    );
    return setting as StoreSettingModel;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => Boolean)
  async deleteSetting(
    @Args('key') key: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<boolean> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    await this.settingsService.delete(key, channelId);
    return true;
  }
}
