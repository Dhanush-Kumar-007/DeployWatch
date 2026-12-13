import type { RequestHandler } from 'express';

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (typeof value !== 'object' || value === null) {
    return value;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, nestedValue] of Object.entries(value)) {
    if (!key.startsWith('$') && !key.includes('.')) {
      sanitized[key] = sanitizeValue(nestedValue);
    }
  }
  return sanitized;
}

export const sanitize: RequestHandler = (request, _response, next) => {
  request.body = sanitizeValue(request.body);
  next();
};
