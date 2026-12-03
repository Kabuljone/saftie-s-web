import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { RESPONSE_MESSAGE_KEY } from '../decorators/response-message.decorator';
import { PageMeta, Paginated, WithMeta } from '../dto/pagination.dto';

export interface Envelope<T> {
  success: true;
  data: T;
  message: string;
  meta?: PageMeta | Record<string, unknown>;
}

/** Wraps every successful JSON response in `{ success, data, message, meta? }`. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const message =
      this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [ctx.getHandler(), ctx.getClass()]) ?? 'OK';
    return next.handle().pipe(
      map((value: unknown) => {
        if (value instanceof Paginated) {
          return { success: true, data: value.items, message, meta: value.meta } satisfies Envelope<unknown>;
        }
        if (value instanceof WithMeta) {
          return { success: true, data: value.data, message, meta: value.meta } satisfies Envelope<unknown>;
        }
        return { success: true, data: value ?? null, message } satisfies Envelope<unknown>;
      }),
    );
  }
}
