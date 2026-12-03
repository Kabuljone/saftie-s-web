import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';

interface ErrorBody {
  success: false;
  data: null;
  message: string;
  /** Machine-readable reason, e.g. ONBOARDING_REQUIRED, USERNAME_TAKEN. */
  code?: string;
  errors?: unknown[];
}

/** Converts every error into the `{ success: false, data: null, message, errors? }` envelope. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toBody(exception);
    if (status === HttpStatus.SERVICE_UNAVAILABLE) {
      this.logger.warn(body.message);
    } else if (status >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      // Unexpected server errors only (no-op when Sentry is not initialised).
      Sentry.captureException(exception);
    }
    if (res.headersSent) return;
    res.status(status).json(body);
  }

  toBody(exception: unknown): { status: number; body: ErrorBody } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const resp = exception.getResponse();
      let message = exception.message;
      let errors: unknown[] | undefined;
      let code: string | undefined;
      if (typeof resp === 'object' && resp !== null) {
        const r = resp as { message?: unknown; errors?: unknown[]; code?: unknown };
        if (typeof r.code === 'string') code = r.code;
        if (Array.isArray(r.message)) {
          message = 'Validation failed';
          errors = r.message;
        } else if (typeof r.message === 'string') {
          message = r.message;
        }
        if (Array.isArray(r.errors)) errors = r.errors;
      } else if (typeof resp === 'string') {
        message = resp;
      }
      return { status, body: { success: false, data: null, message, ...(code ? { code } : {}), ...(errors ? { errors } : {}) } };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return { status: HttpStatus.CONFLICT, body: { success: false, data: null, message: 'Resource already exists' } };
      }
      if (exception.code === 'P2025') {
        return { status: HttpStatus.NOT_FOUND, body: { success: false, data: null, message: 'Resource not found' } };
      }
      if (exception.code === 'P2003') {
        return {
          status: HttpStatus.BAD_REQUEST,
          body: { success: false, data: null, message: 'Related resource does not exist' },
        };
      }
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { success: false, data: null, message: 'Internal server error' },
    };
  }
}
