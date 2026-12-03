import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const AUTH_REQUIRED_KEY = 'authRequired';

/** Restrict a route to the given roles (implies authentication). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Require any signed-in user (VIEWER or higher). */
export const Authenticated = () => SetMetadata(AUTH_REQUIRED_KEY, true);

export const ONBOARDED_REQUIRED_KEY = 'onboardedRequired';

/**
 * Require a signed-in user who finished sign-up (username + terms); otherwise
 * 403 with code ONBOARDING_REQUIRED. Used on everything that earns or spends points.
 */
export const RequireOnboarded = () => SetMetadata(ONBOARDED_REQUIRED_KEY, true);
