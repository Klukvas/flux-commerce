import { Module } from '@nestjs/common';
import { SettingsService } from './services/settings.service.js';
import { ContentPagesService } from './services/content-pages.service.js';
import { SettingsResolver } from './resolvers/settings.resolver.js';
import { ContentPagesResolver } from './resolvers/content-pages.resolver.js';

@Module({
  providers: [SettingsService, ContentPagesService, SettingsResolver, ContentPagesResolver],
  exports: [SettingsService, ContentPagesService],
})
export class SettingsModule {}
