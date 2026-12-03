// Must be the first import: sets up Sentry before anything else loads.
import './instrument';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { API_PREFIX, setupApp } from './setup-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  setupApp(app);

  const swagger = new DocumentBuilder()
    .setTitle('SAFTAZ.MN API')
    .setDescription('Streamer platform REST API. All responses use the { success, data, message, meta? } envelope.')
    .setVersion('1.0')
    .addServer(`/`)
    .addBearerAuth()
    .addCookieAuth('saftaz_at')
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, swagger), {
    jsonDocumentUrl: 'api/docs-json',
  });

  const port = Number(process.env.PORT) || 4000;
  await app.listen(port, '0.0.0.0');
  Logger.log(`API listening on http://localhost:${port}/${API_PREFIX} — docs at /api/docs`, 'Bootstrap');
}

void bootstrap();
