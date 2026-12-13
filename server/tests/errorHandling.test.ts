import express from 'express';
import request from 'supertest';
import { AppError } from '../src/common/errors/AppError';
import { ERROR_CODES } from '../src/common/errors/errorCodes';
import { errorHandler } from '../src/common/middleware/errorHandler';
import { asyncHandler } from '../src/common/utils/asyncHandler';
import { createApp } from '../src/app';

describe('centralized error handling', () => {
  it('returns a 404 envelope for unknown routes', async () => {
    const response = await request(createApp()).get('/api/v1/missing');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: ERROR_CODES.NOT_FOUND },
    });
  });

  it('maps malformed JSON to a validation error', async () => {
    const response = await request(createApp())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{bad');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Malformed JSON body',
      },
    });
  });

  it('serializes an AppError thrown by an async handler', async () => {
    const app = express();
    app.get(
      '/expected-error',
      asyncHandler(async () => {
        throw AppError.forbidden('Access denied');
      }),
    );
    app.use(errorHandler);

    const response = await request(app).get('/expected-error');

    expect(response.status).toBe(403);
    expect(response.body.error).toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
      message: 'Access denied',
    });
  });

  it('returns an internal error without a stack trace for unexpected errors', async () => {
    const app = express();
    app.get(
      '/unexpected-error',
      asyncHandler(async () => {
        throw new Error('test failure');
      }),
    );
    app.use(errorHandler);

    const response = await request(app).get('/unexpected-error');

    expect(response.status).toBe(500);
    expect(response.body.error).toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'test failure',
    });
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });
});
