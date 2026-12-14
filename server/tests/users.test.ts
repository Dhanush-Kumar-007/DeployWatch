import request from 'supertest';
import { createApp } from '../src/app';
import { useTestDb } from './setup/mongo-memory';
import { createUser } from './setup/factories';
import { login, authorization } from './setup/testHelpers';
import { ActivityLogModel } from '../src/modules/activity/activity.model';

useTestDb();

describe('admin users', () => {
  const app = createApp();

  async function createAdminAndLogin(): Promise<{ accessToken: string; userId: string }> {
    await createUser({
      role: 'admin',
      email: 'admin@example.com',
      password: 'Passw0rdOK',
    });
    const session = await login(app, 'admin@example.com', 'Passw0rdOK');
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set(authorization(session.accessToken));
    return { accessToken: session.accessToken, userId: me.body.data.user.id };
  }

  it('lists users with meta and supports pagination, role, and search', async () => {
    const admin = await createAdminAndLogin();
    await createUser({ role: 'developer', email: 'one@example.com', name: 'Alpha One' });
    await createUser({ role: 'viewer', email: 'two@example.com', name: 'Beta Two' });

    const list = await request(app)
      .get('/api/v1/users?page=1&limit=2')
      .set(authorization(admin.accessToken));
    const filtered = await request(app)
      .get('/api/v1/users?role=viewer')
      .set(authorization(admin.accessToken));
    const searched = await request(app)
      .get('/api/v1/users?search=alpha')
      .set(authorization(admin.accessToken));

    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);
    expect(list.body.meta.limit).toBe(2);
    expect(filtered.body.data.every((user: { role: string }) => user.role === 'viewer')).toBe(true);
    expect(searched.body.data).toHaveLength(1);
  });

  it('rejects unauthenticated and developer requests', async () => {
    await createUser({ role: 'developer', email: 'developer@example.com', password: 'Passw0rdOK' });
    const session = await login(app, 'developer@example.com', 'Passw0rdOK');
    const noToken = await request(app).get('/api/v1/users');
    const developer = await request(app)
      .get('/api/v1/users')
      .set(authorization(session.accessToken));
    expect(noToken.status).toBe(401);
    expect(developer.status).toBe(403);
  });

  it('allows an admin to change another role and rejects invalid inputs', async () => {
    const admin = await createAdminAndLogin();
    const target = await createUser({ role: 'developer', email: 'target@example.com' });

    const changed = await request(app)
      .patch(`/api/v1/users/${target.id}/role`)
      .set(authorization(admin.accessToken))
      .send({ role: 'viewer' });
    const invalidRole = await request(app)
      .patch(`/api/v1/users/${target.id}/role`)
      .set(authorization(admin.accessToken))
      .send({ role: 'owner' });
    const invalidId = await request(app)
      .patch('/api/v1/users/not-an-id/role')
      .set(authorization(admin.accessToken))
      .send({ role: 'viewer' });

    expect(changed.status).toBe(200);
    expect(changed.body.data.user.role).toBe('viewer');
    expect(invalidRole.status).toBe(400);
    expect(invalidId.status).toBe(400);
  });

  it('returns 404 for unknown user and blocks self-role changes', async () => {
    const admin = await createAdminAndLogin();
    const unknown = await request(app)
      .patch('/api/v1/users/507f1f77bcf86cd799439011/role')
      .set(authorization(admin.accessToken))
      .send({ role: 'viewer' });
    const self = await request(app)
      .patch(`/api/v1/users/${admin.userId}/role`)
      .set(authorization(admin.accessToken))
      .send({ role: 'developer' });

    expect(unknown.status).toBe(404);
    expect(self.status).toBe(403);
  });

  it('blocks developers from changing roles', async () => {
    await createUser({ role: 'developer', email: 'dev@example.com', password: 'Passw0rdOK' });
    const target = await createUser({ role: 'viewer', email: 'viewer@example.com' });
    const session = await login(app, 'dev@example.com', 'Passw0rdOK');
    const response = await request(app)
      .patch(`/api/v1/users/${target.id}/role`)
      .set(authorization(session.accessToken))
      .send({ role: 'admin' });
    expect(response.status).toBe(403);
  });

  it('creates an activity log when an admin changes a role', async () => {
    const admin = await createAdminAndLogin();
    const target = await createUser({ role: 'developer', email: 'logged-role@example.com' });
    const response = await request(app)
      .patch(`/api/v1/users/${target.id}/role`)
      .set(authorization(admin.accessToken))
      .send({ role: 'viewer' });
    expect(response.status).toBe(200);
    const log = await ActivityLogModel.findOne({ action: 'user.role_changed', entityId: target._id });
    expect(log?.metadata).toEqual({ from: 'developer', to: 'viewer' });
  });
});
