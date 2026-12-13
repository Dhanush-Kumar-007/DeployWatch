import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../src/common/middleware/errorHandler';
import { validate } from '../src/common/middleware/validate';

function createValidationApp() {
  const app = express();
  app.use(express.json());
  app.post(
    '/body',
    validate({ body: z.object({ count: z.coerce.number() }) }),
    (request, response) => response.json({ body: request.body }),
  );
  app.get(
    '/query',
    validate({ query: z.object({ page: z.coerce.number().int() }) }),
    (request, response) =>
      response.json({ query: request.validatedQuery }),
  );
  app.use(errorHandler);
  return app;
}

describe('request validation middleware', () => {
  it('passes parsed body values to the handler', async () => {
    const response = await request(createValidationApp())
      .post('/body')
      .send({ count: '5' });

    expect(response.status).toBe(200);
    expect(response.body.body).toEqual({ count: 5 });
  });

  it('returns validation details with dot-joined paths', async () => {
    const response = await request(createValidationApp())
      .post('/body')
      .send({ count: 'not-a-number' });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'count' }),
      ]),
    );
  });

  it('stores parsed query values without assigning to req.query', async () => {
    const response = await request(createValidationApp()).get('/query?page=3');

    expect(response.status).toBe(200);
    expect(response.body.query).toEqual({ page: 3 });
  });

  it('rejects invalid query parameters', async () => {
    const response = await request(createValidationApp()).get('/query?page=x');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
