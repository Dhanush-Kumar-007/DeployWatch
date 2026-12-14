import request from 'supertest';
import type { Express } from 'express';

export async function login(
  app: Express,
  email: string,
  password: string,
): Promise<{ accessToken: string; cookies: string[] }> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password });

  if (response.status !== 200) {
    throw new Error(`Login failed with status ${response.status}`);
  }

  return {
    accessToken: response.body.data.accessToken as string,
    cookies: Array.isArray(response.headers['set-cookie'])
      ? response.headers['set-cookie']
      : [],
  };
}

export function authorization(accessToken: string): { Authorization: string } {
  return { Authorization: `Bearer ${accessToken}` };
}
