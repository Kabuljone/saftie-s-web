import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AUTH_REQUIRED_KEY, ROLES_KEY } from '../decorators/roles.decorator';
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
    const authRequired = this.reflector.getAllAndOverride<boolean | undefined>(AUTH_REQUIRED_KEY, targets);
    if (!roles?.length && !authRequired) return true;

    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user) throw new UnauthorizedException('Authentication required');
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }
    return true;
  }
}
