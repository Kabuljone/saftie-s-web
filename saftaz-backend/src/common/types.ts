import { Role } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  /** False until the viewer finished sign-up (username + terms). */
  onboarded: boolean;
  createdAt: Date;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  /** Active session of `user` (sessions table). */
  sessionId?: string;
  /** Set when a token was sent but its session is over; protected routes answer 401 SESSION_EXPIRED. */
  authError?: 'SESSION_EXPIRED';
  /** Unique id of this request (main log, X-Request-Id). */
  requestId?: string;
}
