import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AUTH_REQUIRED_KEY, ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthUser } from '../types';
import { RolesGuard } from './roles.guard';

function ctxFor(user?: Partial<AuthUser>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guardWith(meta: Record<string, unknown>): RolesGuard {
  const reflector = { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows public routes without a user', () => {
    expect(guardWith({}).canActivate(ctxFor())).toBe(true);
  });

  it('requires a user for @Authenticated()', () => {
    const guard = guardWith({ [AUTH_REQUIRED_KEY]: true });
    expect(() => guard.canActivate(ctxFor())).toThrow(UnauthorizedException);
    expect(guard.canActivate(ctxFor({ role: Role.VIEWER }))).toBe(true);
  });

  it('returns 401 for anonymous users on role-protected routes', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.ADMIN] });
    expect(() => guard.canActivate(ctxFor())).toThrow(UnauthorizedException);
  });

  it('returns 403 when the role is not allowed', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.STREAMER, Role.ADMIN] });
    expect(() => guard.canActivate(ctxFor({ role: Role.VIEWER }))).toThrow(ForbiddenException);
  });

  it('allows listed roles', () => {
    const guard = guardWith({ [ROLES_KEY]: [Role.STREAMER, Role.ADMIN] });
    expect(guard.canActivate(ctxFor({ role: Role.STREAMER }))).toBe(true);
    expect(guard.canActivate(ctxFor({ role: Role.ADMIN }))).toBe(true);
  });
});
