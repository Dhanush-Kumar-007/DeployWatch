import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { createApp } from '../src/app';
import { useTestDb } from './setup/mongo-memory';
import { createUser } from './setup/factories';

useTestDb();

describe('authentication', () => {
  const app = createApp();

  it('registers the first user as admin and sets an HttpOnly refresh cookie', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Admin User',
      email: 'Admin@Example.com',
      password: 'Passw0rdOK',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('admin');
    expect(response.body.data.accessToken).toBeTruthy();
    expect(response.body.data).not.toHaveProperty('refreshToken');
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(response.headers['set-cookie'][0]).toContain('refreshToken=');
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('Path=/api/v1/auth');
  });

  it('registers later users as developers', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Passw0rdOK',
    });
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Developer User',
      email: 'developer@example.com',
      password: 'Passw0rdOK',
    });
    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('developer');
  });

  it('rejects duplicate email and extra fields', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'Passw0rdOK',
    });
    const duplicate = await request(app).post('/api/v1/auth/register').send({
      name: 'Second User',
      email: 'duplicate@example.com',
      password: 'Passw0rdOK',
    });
    const extra = await request(app).post('/api/v1/auth/register').send({
      name: 'Extra User',
      email: 'extra@example.com',
      password: 'Passw0rdOK',
      role: 'admin',
    });
    expect(duplicate.status).toBe(409);
    expect(extra.status).toBe(400);
  });

  it.each([
    [{ name: 'User', email: 'bad', password: 'Passw0rdOK' }, 'email'],
    [{ name: 'User', email: 'valid@example.com', password: 'short' }, 'password'],
    [{ name: 'User', email: 'valid@example.com', password: 'passwordonly' }, 'password'],
  ])('rejects invalid registration %#', async (body) => {
    const response = await request(app).post('/api/v1/auth/register').send(body);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in and rejects wrong password and unknown email identically', async () => {
    await createUser({ email: 'login@example.com', password: 'Passw0rdOK' });
    const success = await request(app).post('/api/v1/auth/login').send({
      email: 'login@example.com',
      password: 'Passw0rdOK',
    });
    const wrong = await request(app).post('/api/v1/auth/login').send({
      email: 'login@example.com',
      password: 'Wrongpass1',
    });
    const unknown = await request(app).post('/api/v1/auth/login').send({
      email: 'unknown@example.com',
      password: 'Wrongpass1',
    });
    expect(success.status).toBe(200);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('does not log in inactive users', async () => {
    await createUser({ email: 'inactive@example.com', password: 'Passw0rdOK' });
    const inactive = await import('../src/modules/users/user.model');
    await inactive.UserModel.updateOne(
      { email: 'inactive@example.com' },
      { isActive: false },
    );
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'inactive@example.com',
      password: 'Passw0rdOK',
    });
    expect(response.status).toBe(401);
  });

  it('returns me for an access token and rejects missing or expired tokens', async () => {
    const registered = await request(app).post('/api/v1/auth/register').send({
      name: 'Me User',
      email: 'me@example.com',
      password: 'Passw0rdOK',
    });
    const token = registered.body.data.accessToken as string;
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    const missing = await request(app).get('/api/v1/auth/me');

    const expired = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', role: 'admin', type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '-10s' },
    );
    const expiredResponse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(me.status).toBe(200);
    expect(missing.status).toBe(401);
    expect(expiredResponse.status).toBe(401);
    expect(expiredResponse.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rejects refresh tokens used as bearer tokens', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Token User',
      email: 'tokens@example.com',
      password: 'Passw0rdOK',
    });
    const cookieHeader = response.headers['set-cookie'];
    const cookie = Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader;
    const refreshToken = cookie.split(';')[0].replace('refreshToken=', '');
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${refreshToken}`);
    expect(me.status).toBe(401);
  });

  it('refreshes from a valid cookie and rejects missing or garbage cookies', async () => {
    const registered = await request(app).post('/api/v1/auth/register').send({
      name: 'Refresh User',
      email: 'refresh@example.com',
      password: 'Passw0rdOK',
    });
    const cookieHeader = registered.headers['set-cookie'];
    const cookie = Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader;
    const valid = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie);
    const missing = await request(app).post('/api/v1/auth/refresh');
    const garbage = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', 'refreshToken=garbage');

    expect(valid.status).toBe(200);
    expect(valid.body.data.accessToken).toBeTruthy();
    expect(missing.status).toBe(401);
    expect(garbage.status).toBe(401);
  });

  it('logs out and expires the refresh cookie', async () => {
    const response = await request(app).post('/api/v1/auth/logout');
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toContain('refreshToken=');
    expect(response.headers['set-cookie'][0]).toMatch(/Expires=|Max-Age=0/);
  });
});
