import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthedRequest } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { PrismaService } from '../prisma/prisma.service';
import { REDACTED, redact, redactBody, redactUrl } from './redact';

/** Request headers worth keeping (everything else is noise or a secret). */
const KEEP_HEADERS = ['user-agent', 'referer', 'origin', 'content-type', 'content-length', 'accept-language', 'x-forwarded-for', 'cf-ipcountry', 'cf-ray'];
const FLUSH_EVERY_MS = 2_000;
const FLUSH_AT = 100;
const MAX_QUEUE = 5_000;

/** Paths not logged: Docker health checks and Swagger UI assets. */
export function skipMainLog(method: string, path: string): boolean {
  return method === 'OPTIONS' || path === '/api/v1/health' || path.startsWith('/api/docs');
}

/**
 * Main log: every API request and its response (secrets redacted) is saved to `main_logs`.
 * Rows are queued and written in batches so requests are never slowed down; a failing database
 * only drops log rows (with a warning), never requests.
 */
@Injectable()
export class MainLogService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('MainLog');
  private queue: Prisma.MainLogCreateManyInput[] = [];
  private timer: NodeJS.Timeout | null = null;
  private flushing: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  get enabled(): boolean {
    return this.config.get('MAIN_LOG_ENABLED') !== 'false';
  }

  get retentionDays(): number {
    const v = Number(this.config.get('MAIN_LOG_RETENTION_DAYS'));
    return Number.isFinite(v) && v >= 1 ? v : 90;
  }

  onModuleInit(): void {
    this.timer = setInterval(() => void this.flush(), FLUSH_EVERY_MS);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }

  /** Express middleware (registered first in setupApp, so it sees every request). */
  middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const path = (req.originalUrl || req.url).split('?')[0];
      if (!this.enabled || skipMainLog(req.method, path)) return next();

      const started = process.hrtime.bigint();
      const requestId = randomUUID();
      (req as AuthedRequest).requestId = requestId;
      res.setHeader('X-Request-Id', requestId);

      let responseBody: unknown;
      let captured = false;
      const json = res.json.bind(res);
      res.json = (body: unknown) => {
        if (!captured) {
          captured = true;
          responseBody = body;
        }
        return json(body);
      };
      const send = res.send.bind(res);
      res.send = (body: unknown) => {
        if (!captured) {
          captured = true;
          responseBody = typeof body === 'string' && /^\s*[[{]/.test(body) ? safeParse(body) : body;
        }
        return send(body);
      };

      res.on('finish', () => {
        const durationMs = Number((process.hrtime.bigint() - started) / 1_000_000n);
        const location = res.getHeader('location');
        const body = location ? { redirect: redactUrl(String(location)) } : responseBody;
        this.record(req as AuthedRequest, res.statusCode, durationMs, requestId, path, body);
      });
      next();
    };
  }

  private record(req: AuthedRequest, statusCode: number, durationMs: number, requestId: string, path: string, body: unknown): void {
    try {
      const headers: Record<string, unknown> = {};
      for (const h of KEEP_HEADERS) if (req.headers[h] !== undefined) headers[h] = req.headers[h];
      if (req.headers.authorization) headers.authorization = REDACTED;
      if (req.headers.cookie) headers.cookie = REDACTED;
      const errorCode = body && typeof body === 'object' && (body as { success?: boolean }).success === false ? (body as { code?: string }).code : undefined;
      const query = req.query && Object.keys(req.query).length ? redact(req.query) : null;

      this.queue.push({
        requestId,
        method: req.method.slice(0, 10),
        path: path.slice(0, 1024),
        query: (query ?? Prisma.DbNull) as Prisma.InputJsonValue,
        statusCode,
        durationMs,
        userId: req.user?.id ?? null,
        sessionId: req.sessionId ?? null,
        ip: clientIp(req),
        userAgent: (req.headers['user-agent'] ?? '').slice(0, 512) || null,
        requestHeaders: redact(headers) as Prisma.InputJsonValue,
        requestBody: jsonOrNull(redactBody(req.body)),
        responseBody: jsonOrNull(redactBody(body)),
        errorCode: errorCode?.slice(0, 64) ?? (statusCode >= 400 ? `HTTP_${statusCode}` : null),
      });
      if (this.queue.length > MAX_QUEUE) {
        const dropped = this.queue.length - MAX_QUEUE;
        this.queue.splice(0, dropped);
        this.logger.warn(`Main log queue full, dropped ${dropped} oldest rows`);
      }
      if (this.queue.length >= FLUSH_AT) void this.flush();
    } catch (err) {
      this.logger.warn(`Could not record request: ${(err as Error).message}`);
    }
  }

  /** Writes queued rows (also used by tests to make rows visible immediately). */
  async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    if (!this.queue.length) return;
    const batch = this.queue.splice(0, this.queue.length);
    this.flushing = this.prisma.mainLog
      .createMany({ data: batch })
      .then(() => undefined)
      .catch((err: Error) => this.logger.warn(`Could not save ${batch.length} main log rows: ${err.message}`))
      .finally(() => {
        this.flushing = null;
      });
    return this.flushing;
  }

  /** Daily clean-up: rows older than MAIN_LOG_RETENTION_DAYS. */
  @Cron('30 3 * * *', { name: 'main-log-retention', timeZone: 'Asia/Ulaanbaatar' })
  async purgeOld(): Promise<number> {
    const before = new Date(Date.now() - this.retentionDays * 24 * 3_600_000);
    const { count } = await this.prisma.mainLog.deleteMany({ where: { createdAt: { lt: before } } });
    if (count) this.logger.log(`Deleted ${count} main log rows older than ${this.retentionDays} days`);
    return count;
  }
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s) as unknown;
  } catch {
    return s;
  }
}

function jsonOrNull(v: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return v === null || v === undefined ? Prisma.DbNull : (v as Prisma.InputJsonValue);
}
