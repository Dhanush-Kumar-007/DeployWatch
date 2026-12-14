import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError';
import { verifyAccessToken } from '../utils/token';

export const authenticate: RequestHandler = (request, _response, next) => {
  const header = request.headers.authorization;
  if (!header || !/^Bearer .+$/.test(header)) {
    next(AppError.unauthenticated('Authentication required'));
    return;
  }

  try {
    const payload = verifyAccessToken(header.slice(7).trim());
    request.user = { id: payload.sub, role: payload.role };
    next();
  } catch (error) {
    next(error);
  }
};
