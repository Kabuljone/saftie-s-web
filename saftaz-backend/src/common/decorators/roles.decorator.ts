import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const AUTH_REQUIRED_KEY = 'authRequired';

/** Restrict a route to the given roles (implies authentication). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Require any signed-in user (VIEWER or higher). */
export const Authenticated = () => SetMetadata(AUTH_REQUIRED_KEY, true);
