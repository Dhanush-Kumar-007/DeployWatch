import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/AppError';

export interface ValidationSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

function issueDetails(error: z.ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (request, _response, next) => {
    const issues: Array<{ path: string; message: string }> = [];

    if (schemas.body) {
      const parsed = schemas.body.safeParse(request.body);
      if (parsed.success) {
        request.body = parsed.data;
      } else {
        issues.push(...issueDetails(parsed.error));
      }
    }

    if (schemas.params) {
      const parsed = schemas.params.safeParse(request.params);
      if (parsed.success) {
        request.params = parsed.data as typeof request.params;
      } else {
        issues.push(...issueDetails(parsed.error));
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(request.query);
      if (parsed.success) {
        request.validatedQuery = parsed.data;
      } else {
        issues.push(...issueDetails(parsed.error));
      }
    }

    if (issues.length > 0) {
      next(AppError.validation('Request validation failed', issues));
      return;
    }

    next();
  };
}
