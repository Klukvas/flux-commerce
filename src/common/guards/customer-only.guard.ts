import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { AuthenticatedUser } from '../../modules/auth/types/jwt-payload.type.js';

@Injectable()
export class CustomerOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{ req: { user?: AuthenticatedUser } }>();

    if (req.user?.type !== 'customer') {
      throw new ForbiddenException('This endpoint is only accessible to customers');
    }

    return true;
  }
}
