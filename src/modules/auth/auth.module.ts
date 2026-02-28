import { Module } from '@nestjs/common';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { AppConfigService } from '../../common/config/config.service.js';
import { TOKEN_SERVICE, GUEST_SESSION_SERVICE } from '../../common/guards/auth.guard.js';
import { PasswordService } from './services/password.service.js';
import { TokenService } from './services/token.service.js';
import { CustomerAuthService } from './services/customer-auth.service.js';
import { AdminAuthService } from './services/admin-auth.service.js';
import { GuestSessionService } from './services/guest-session.service.js';
import { CustomerAuthResolver } from './resolvers/customer-auth.resolver.js';
import { AdminAuthResolver } from './resolvers/admin-auth.resolver.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): JwtModuleOptions => ({
        secret: config.get('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: config.get('JWT_ACCESS_EXPIRES_IN'),
          algorithm: 'HS256',
        } as JwtModuleOptions['signOptions'],
      }),
    }),
  ],
  providers: [
    PasswordService,
    TokenService,
    CustomerAuthService,
    AdminAuthService,
    GuestSessionService,
    CustomerAuthResolver,
    AdminAuthResolver,
    { provide: TOKEN_SERVICE, useExisting: TokenService },
    { provide: GUEST_SESSION_SERVICE, useExisting: GuestSessionService },
  ],
  exports: [TokenService, GuestSessionService, TOKEN_SERVICE, GUEST_SESSION_SERVICE],
})
export class AuthModule {}
