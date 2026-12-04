import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { MainLogService } from './main-log/main-log.service';
import { trustProxySetting } from './common/utils/request.util';

export const API_PREFIX = 'api/v1';

/** Shared HTTP setup used by main.ts and the e2e tests. */
export function setupApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const express = app as NestExpressApplication;
  // Behind Nginx (and Cloudflare): TRUST_PROXY = number of proxy hops in front of the API (default 1).
  express.set('trust proxy', trustProxySetting(config.get<string>('TRUST_PROXY')));
  express.disable('x-powered-by');

  app.setGlobalPrefix(API_PREFIX);
  // First middleware: every request and its response go to the main_logs table (secrets redacted).
  app.use(app.get(MainLogService).middleware());
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // HSTS only in production (served over HTTPS by Cloudflare / Nginx).
      hsts: config.get('NODE_ENV') === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
    }),
  );
  app.use(cookieParser(config.getOrThrow<string>('JWT_SECRET')));
  // Only the website may call the API with cookies.
  app.enableCors({
    origin: (config.get<string>('FRONTEND_URL') || 'http://localhost:3000').split(',').map((o) => o.trim().replace(/\/$/, '')),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.enableShutdownHooks();
}
