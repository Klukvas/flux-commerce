import { Module } from '@nestjs/common';
import { AttributeDefinitionsService } from './services/attribute-definitions.service.js';
import { AttributeValidationService } from './services/attribute-validation.service.js';
import { AttributeDefinitionsResolver } from './resolvers/attribute-definitions.resolver.js';

@Module({
  providers: [
    AttributeDefinitionsService,
    AttributeValidationService,
    AttributeDefinitionsResolver,
  ],
  exports: [AttributeDefinitionsService, AttributeValidationService],
})
export class AttributesModule {}
