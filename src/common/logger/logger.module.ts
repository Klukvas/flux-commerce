import { Module } from '@nestjs/common';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { type IncomingMessage } from 'node:http';
import { randomUUID } from 'node:crypto';
import { AppConfigService } from '../config/config.service.js';

const PII_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'password',
  'email',
  'phone',
  'token',
  'accessToken',
  'refreshToken',
  'creditCard',
  'cardNumber',
  'cvv',
  'ssn',
];

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.isProduction ? 'info' : 'debug',
          transport: config.isDevelopment
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
          redact: {
            paths: PII_PATHS,
            censor: '[REDACTED]',
          },
          genReqId: (req: IncomingMessage) =>
            (req.headers['x-request-id'] as string | undefined) ?? randomUUID(),
        },
      }),
    }),
  ],
})
export class AppLoggerModule {}
