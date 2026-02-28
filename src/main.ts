import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';
import { AppConfigService } from './common/config/config.service.js';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, rawBody: true });

  const config = app.get(AppConfigService);
  const logger = app.get(Logger);
  app.useLogger(logger);

  app.use(cookieParser());
  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction ? undefined : false,
    }),
  );

  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
  });

  app.useGlobalInterceptors(new TimeoutInterceptor());
  app.enableShutdownHooks();

  const prefix = config.get('API_PREFIX');
  if (prefix) {
    app.setGlobalPrefix(prefix);
  }

  const port = config.get('PORT');
  await app.listen(port);

  logger.log(`Application running on port ${port}`);
}

void bootstrap().catch((error: unknown) => {
  console.error('Fatal bootstrap error:', error);
  process.exit(1);
});
