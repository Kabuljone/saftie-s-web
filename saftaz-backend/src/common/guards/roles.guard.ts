import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AUTH_REQUIRED_KEY, ONBOARDED_REQUIRED_KEY, ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthedRequest } from '../types';

/**
 * Role-based access control. Runs after JwtAuthGuard has (optionally) attached `req.user`.
 * - no metadata            -> public route
 * - @Authenticated()       -> any signed-in user
 * - @Roles(...roles)       -> signed-in user whose role is listed
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    const onboardedRequired = this.reflector.getAllAndOverride<boolean | undefined>(ONBOARDED_REQUIRED_KEY, targets);
    const authRequired = this.reflector.getAllAndOverride<boolean | undefined>(AUTH_REQUIRED_KEY, targets) || onboardedRequired;
    if (!roles?.length && !authRequired) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const user = req.user;
    if (!user) {
      throw new UnauthorizedException(
        req.authError === 'SESSION_EXPIRED' ? { message: 'Your session ended. Please sign in again.', code: 'SESSION_EXPIRED' } : 'Authentication required',
      );
    }
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }
    if (onboardedRequired && !user.onboarded) {
      throw new ForbiddenException({
        message: 'Finish signing up first: choose a username and accept the terms',
        code: 'ONBOARDING_REQUIRED',
      });
    }
    return true;
  }
}
