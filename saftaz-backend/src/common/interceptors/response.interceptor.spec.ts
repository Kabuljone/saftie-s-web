import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { Paginated } from '../dto/pagination.dto';
import { ResponseInterceptor } from './response.interceptor';

const ctx = { getHandler: () => undefined, getClass: () => undefined } as unknown as ExecutionContext;
const reflector = { getAllAndOverride: () => 'Stream information retrieved' } as unknown as Reflector;

describe('ResponseInterceptor', () => {
  const interceptor = new ResponseInterceptor(reflector);

  it('wraps plain values in the envelope', async () => {
    const out = await lastValueFrom(interceptor.intercept(ctx, { handle: () => of({ a: 1 }) } as CallHandler));
    expect(out).toEqual({ success: true, data: { a: 1 }, message: 'Stream information retrieved' });
  });

  it('puts pagination meta beside data', async () => {
    const page = new Paginated([1, 2], { page: 1, limit: 2, total: 5, totalPages: 3 });
    const out = await lastValueFrom(interceptor.intercept(ctx, { handle: () => of(page) } as CallHandler));
    expect(out).toEqual({
      success: true,
      data: [1, 2],
      message: 'Stream information retrieved',
      meta: { page: 1, limit: 2, total: 5, totalPages: 3 },
    });
  });
});
