import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import * as authService from './auth.service';

export async function register(request: Request, response: Response): Promise<void> {
  const result = await authService.register(request.body);
  setRefreshCookie(response, result.refreshToken);
  sendSuccess(response, { user: result.user, accessToken: result.accessToken }, 201);
}

export async function login(request: Request, response: Response): Promise<void> {
  const result = await authService.login(request.body);
  setRefreshCookie(response, result.refreshToken);
  sendSuccess(response, { user: result.user, accessToken: result.accessToken });
}

export async function refresh(request: Request, response: Response): Promise<void> {
  const refreshToken = request.cookies?.refreshToken;
  if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
    throw AppError.unauthenticated('Refresh token is required');
  }
  const result = await authService.refresh(refreshToken);
  sendSuccess(response, result);
}

export async function logout(_request: Request, response: Response): Promise<void> {
  clearRefreshCookie(response);
  sendSuccess(response, { message: 'Logged out' });
}

export async function me(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw AppError.unauthenticated('Authentication required');
  }
  const user = await authService.getMe(request.user.id);
  sendSuccess(response, { user });
}

function setRefreshCookie(response: Response, token: string): void {
  response.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(response: Response): void {
  response.clearCookie('refreshToken', {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}
