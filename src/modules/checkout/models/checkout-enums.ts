import { registerEnumType } from '@nestjs/graphql';
import { CheckoutStatus, CheckoutStep, StepStatus } from '@prisma/client';

registerEnumType(CheckoutStatus, { name: 'CheckoutStatus' });
registerEnumType(CheckoutStep, { name: 'CheckoutStep' });
registerEnumType(StepStatus, { name: 'StepStatus' });

export { CheckoutStatus, CheckoutStep, StepStatus };
