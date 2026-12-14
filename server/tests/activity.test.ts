import request from 'supertest';
import { createApp } from '../src/app';
import { useTestDb } from './setup/mongo-memory';
import { createUser, createProject } from './setup/factories';
import { login, authorization } from './setup/testHelpers';
import { logActivity } from '../src/modules/activity/activity.service';
import { UserModel } from '../src/modules/users/user.model';

useTestDb();

describe('activity', () => {
  const app = createApp();

  async function session(role: 'admin' | 'developer' | 'viewer', email: string) {
    const user = await createUser({ role, email, password: 'Passw0rdOK' });
    const loggedIn = await login(app, email, 'Passw0rdOK');
    return { user, token: loggedIn.accessToken };
  }

  it('scopes activity for admins and developers and hides user-level logs', async () => {
    const admin = await session('admin', 'admin-activity@example.com');
    const developer = await session('developer', 'dev-activity@example.com');
    const other = await session('developer', 'other-activity@example.com');
    const owned = await createProject({ ownerId: developer.user.id, key: 'ACT1' });
    const foreign = await createProject({ ownerId: other.user.id, key: 'ACT2' });
    await logActivity({ actorId: developer.user.id, projectId: owned.id, entityType: 'project', entityId: owned.id, action: 'project.updated', metadata: { fields: ['name'] } });
    await logActivity({ actorId: other.user.id, projectId: foreign.id, entityType: 'project', entityId: foreign.id, action: 'project.updated', metadata: { fields: ['name'] } });
    await logActivity({ actorId: admin.user.id, entityType: 'user', entityId: developer.user.id, action: 'user.role_changed', metadata: { from: 'developer', to: 'viewer' } });

    const adminList = await request(app).get('/api/v1/activity').set(authorization(admin.token));
    const devList = await request(app).get('/api/v1/activity').set(authorization(developer.token));
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.some((item: { action: string }) => item.action === 'user.role_changed')).toBe(true);
    expect(devList.status).toBe(200);
    expect(devList.body.data.some((item: { projectId?: string }) => item.projectId === foreign.id)).toBe(false);
    expect(devList.body.data.some((item: { action: string }) => item.action === 'user.role_changed')).toBe(false);
  });

  it('filters activity by project/action and paginates', async () => {
    const admin = await session('admin', 'admin-filter@example.com');
    const member = await session('developer', 'dev-filter@example.com');
    const project = await createProject({ ownerId: member.user.id, key: 'ACTF1' });
    await logActivity({ actorId: member.user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.archived' });
    await logActivity({ actorId: member.user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.updated', metadata: {} });

    const projectFilter = await request(app).get(`/api/v1/activity?projectId=${project.id}`).set(authorization(admin.token));
    const actionFilter = await request(app).get('/api/v1/activity?action=project.archived').set(authorization(admin.token));
    const paginated = await request(app).get('/api/v1/activity?limit=1&page=1').set(authorization(admin.token));
    expect(projectFilter.status).toBe(200);
    expect(projectFilter.body.data.length).toBeGreaterThanOrEqual(2);
    expect(actionFilter.body.data.every((item: { action: string }) => item.action === 'project.archived')).toBe(true);
    expect(paginated.body.meta.limit).toBe(1);
  });

  it('rejects invalid project IDs, inaccessible projects and missing tokens', async () => {
    const outsider = await session('developer', 'out-activity@example.com');
    const owner = await session('developer', 'owner-activity@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'ACTX1' });
    expect((await request(app).get('/api/v1/activity?projectId=bad').set(authorization(owner.token))).status).toBe(400);
    expect((await request(app).get(`/api/v1/activity?projectId=${project.id}`).set(authorization(outsider.token))).status).toBe(404);
    expect((await request(app).get('/api/v1/activity')).status).toBe(401);
  });

  it('returns actor names and tolerates missing actors', async () => {
    const admin = await session('admin', 'actor-admin@example.com');
    const deletedActor = await createUser({ role: 'developer', email: 'deleted-actor@example.com' });
    const project = await createProject({ ownerId: admin.user.id, key: 'ACTOR1' });
    await logActivity({ actorId: admin.user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.created' });
    await logActivity({ actorId: deletedActor.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.updated', metadata: { fields: ['name'] } });
    await UserModel.deleteOne({ _id: deletedActor._id });

    const response = await request(app).get('/api/v1/activity').set(authorization(admin.token));
    expect(response.status).toBe(200);
    const createdItem = response.body.data.find((item: { action: string }) => item.action === 'project.created');
    const updatedItem = response.body.data.find((item: { action: string }) => item.action === 'project.updated');
    expect(createdItem.actor).toEqual({ id: admin.user.id, name: 'Test User' });
    expect(updatedItem.actor).toBeNull();
  });
});
