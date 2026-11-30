import { Role } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  createdAt: Date;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}
