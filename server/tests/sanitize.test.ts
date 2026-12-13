import express from 'express';
import request from 'supertest';
import { errorHandler } from '../src/common/middleware/errorHandler';
import { sanitize } from '../src/common/middleware/sanitize';

describe('request body sanitization', () => {
  it('removes operator and dotted keys recursively while preserving normal values', async () => {
    const app = express();
    app.use(express.json());
    app.use(sanitize);
    app.post('/echo', (incoming, response) => response.json(incoming.body));
    app.use(errorHandler);

    const response = await request(app).post('/echo').send({
      safe: 'value',
      $ne: 'operator',
      nested: {
        keep: true,
        'dotted.key': 'remove',
        $where: 'remove',
      },
      list: [{ $gt: 1, keep: 2 }],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      safe: 'value',
      nested: { keep: true },
      list: [{ keep: 2 }],
    });
  });
});
