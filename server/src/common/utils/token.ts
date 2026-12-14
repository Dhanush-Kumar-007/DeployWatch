import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import type { Role } from '../constants/enums';
import { AppError } from '../errors/AppError';

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string;
  type: 'refresh';
}

export function signAccessToken(input: { userId: string; role: Role }): string {
  return jwt.sign(
    { sub: input.userId, role: input.role, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN } as SignOptions,
  );
}

export function signRefreshToken(input: { userId: string }): string {
  return jwt.sign(
    { sub: input.userId, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as SignOptions,
  );
}

function verifyPayload(
  token: string,
  secret: string,
  expectedType: 'access' | 'refresh',
): JwtPayload {
  try {
    const payload = jwt.verify(token, secret) as JwtPayload;
    if (payload.type !== expectedType || typeof payload.sub !== 'string') {
      throw AppError.unauthenticated('Invalid or malformed token');
    }
    return payload;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw AppError.tokenExpired(
        expectedType === 'refresh'
          ? 'Refresh token has expired'
          : 'Access token has expired',
      );
    }
    throw AppError.unauthenticated('Invalid or malformed token');
  }
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = verifyPayload(token, env.JWT_ACCESS_SECRET, 'access');
  const role = payload.role;
  if (role !== 'admin' && role !== 'developer' && role !== 'viewer') {
    throw AppError.unauthenticated('Invalid or malformed token');
  }
  return payload as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const payload = verifyPayload(token, env.JWT_REFRESH_SECRET, 'refresh');
  return payload as RefreshTokenPayload;
}
