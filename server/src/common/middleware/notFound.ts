import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError';

export const notFound: RequestHandler = (request, _response, next) => {
  next(AppError.notFound(`${request.method} ${request.path} not found`));
};
