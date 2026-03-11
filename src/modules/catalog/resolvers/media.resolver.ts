import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import {
  RequestMediaUploadPayload,
  ConfirmMediaUploadPayload,
  UpdateMediaPayload,
  DeleteMediaPayload,
} from '../models/catalog-payloads.model.js';
import { RequestMediaUploadInput, requestMediaUploadSchema } from '../dto/upload-media.input.js';
import { MediaService } from '../services/media.service.js';

@Resolver(() => MediaAssetModel)
export class MediaResolver {
  constructor(private readonly mediaService: MediaService) {}

  @Roles('admin', 'superadmin')
  @Mutation(() => RequestMediaUploadPayload)
  async requestMediaUpload(
    @Args('input') input: RequestMediaUploadInput,
  ): Promise<typeof RequestMediaUploadPayload> {
    const validation = requestMediaUploadSchema.safeParse(input);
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

    const result = await this.mediaService.requestUpload(validation.data);
    return {
      mediaAsset: result.mediaAsset as unknown as MediaAssetModel,
      uploadUrl: result.uploadUrl,
    };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ConfirmMediaUploadPayload)
  async confirmMediaUpload(@Args('id') id: string): Promise<typeof ConfirmMediaUploadPayload> {
    const result = await this.mediaService.confirmUpload(id);
    if (!result) {
      return {
        message: 'Media asset not found',
        code: 'NOT_FOUND',
        entity: 'MediaAsset',
        entityId: id,
      };
    }
    return { mediaAsset: result as unknown as MediaAssetModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateMediaPayload)
  async updateMediaAsset(
    @Args('id') id: string,
    @Args('altText') altText: string,
  ): Promise<typeof UpdateMediaPayload> {
    const result = await this.mediaService.updateAltText(id, altText);
    if (!result) {
      return {
        message: 'Media asset not found',
        code: 'NOT_FOUND',
        entity: 'MediaAsset',
        entityId: id,
      };
    }
    return { mediaAsset: result as unknown as MediaAssetModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => [MediaAssetModel])
  async reorderMedia(
    @Args('ids', { type: () => [String] }) ids: string[],
    @Args('productId', { nullable: true }) productId?: string,
    @Args('variantId', { nullable: true }) variantId?: string,
  ): Promise<MediaAssetModel[]> {
    return this.mediaService.reorder(ids, { productId, variantId }) as Promise<MediaAssetModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteMediaPayload)
  async deleteMedia(@Args('id') id: string): Promise<typeof DeleteMediaPayload> {
    const result = await this.mediaService.delete(id);
    if (!result) {
      return {
        message: 'Media asset not found',
        code: 'NOT_FOUND',
        entity: 'MediaAsset',
        entityId: id,
      };
    }
    return { success: true };
  }
}
