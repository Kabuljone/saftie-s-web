import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

export const API_PREFIX = 'api/v1';

/** Shared HTTP setup used by main.ts and the e2e tests. */
export function setupApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const express = app as NestExpressApplication;
  express.set('trust proxy', 1); // behind Nginx / Cloudflare
  express.disable('x-powered-by');

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser(config.getOrThrow<string>('JWT_SECRET')));
  app.enableCors({
    origin: (config.get<string>('FRONTEND_URL') || 'http://localhost:3000').split(',').map((o) => o.trim()),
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
