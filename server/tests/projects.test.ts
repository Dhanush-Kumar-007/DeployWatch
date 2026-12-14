import request from 'supertest';
import { createApp } from '../src/app';
import { useTestDb } from './setup/mongo-memory';
import { createUser, createProject } from './setup/factories';
import { login, authorization } from './setup/testHelpers';
import { ActivityLogModel } from '../src/modules/activity/activity.model';
import { DeploymentModel } from '../src/modules/deployments/deployment.model';
import { IncidentModel } from '../src/modules/incidents/incident.model';

useTestDb();

describe('projects', () => {
  const app = createApp();

  async function session(role: 'admin' | 'developer' | 'viewer', email: string) {
    const user = await createUser({ role, email, password: 'Passw0rdOK', name: `${role} User` });
    const loggedIn = await login(app, email, 'Passw0rdOK');
    return { user, token: loggedIn.accessToken };
  }

  it('creates projects for developers and rejects viewers, missing tokens, duplicates and invalid fields', async () => {
    const developer = await session('developer', 'dev-create@example.com');
    const viewer = await session('viewer', 'viewer-create@example.com');
    const created = await request(app).post('/api/v1/projects').set(authorization(developer.token)).send({ name: 'Deploy App', key: 'app1', description: 'Main app' });
    expect(created.status).toBe(201);
    expect(created.body.data.project.owner.id).toBe(developer.user.id);
    expect(created.body.data.project.key).toBe('APP1');
    expect(created.body.data.project.myAccess).toBe('owner');
    expect(created.body.data.project).not.toHaveProperty('_id');

    expect((await request(app).post('/api/v1/projects').set(authorization(viewer.token)).send({ name: 'Viewer App', key: 'VIEW1' })).status).toBe(403);
    expect((await request(app).post('/api/v1/projects').send({ name: 'No Token', key: 'NOT1' })).status).toBe(401);
    expect((await request(app).post('/api/v1/projects').set(authorization(developer.token)).send({ name: 'Duplicate', key: 'app1' })).status).toBe(409);
    expect((await request(app).post('/api/v1/projects').set(authorization(developer.token)).send({ name: 'X', key: 'APP1' })).status).toBe(400);
    expect((await request(app).post('/api/v1/projects').set(authorization(developer.token)).send({ name: 'Bad Key', key: '1bad' })).status).toBe(400);
    expect((await request(app).post('/api/v1/projects').set(authorization(developer.token)).send({ name: 'Extra', key: 'EXT1', ownerId: developer.user.id })).status).toBe(400);
    expect(await ActivityLogModel.countDocuments({ action: 'project.created' })).toBeGreaterThanOrEqual(1);
  });

  it('scopes project lists by access and filters archived/search/pagination', async () => {
    const admin = await session('admin', 'admin-list@example.com');
    const developer = await session('developer', 'dev-list@example.com');
    const viewer = await session('viewer', 'viewer-list@example.com');
    const owned = await createProject({ ownerId: developer.user.id, key: 'OWN1', name: 'Owned Search' });
    const memberProject = await createProject({ ownerId: admin.user.id, key: 'MEM1', name: 'Member Search', members: [{ userId: viewer.user.id }, { userId: developer.user.id }] });
    const foreign = await createProject({ ownerId: admin.user.id, key: 'FOR1', name: 'Foreign App' });
    await createProject({ ownerId: admin.user.id, key: 'ARCH1', name: 'Archived App', isArchived: true });

    const adminList = await request(app).get('/api/v1/projects?archived=all').set(authorization(admin.token));
    const adminDefault = await request(app).get('/api/v1/projects').set(authorization(admin.token));
    const devList = await request(app).get('/api/v1/projects').set(authorization(developer.token));
    const viewerList = await request(app).get('/api/v1/projects').set(authorization(viewer.token));
    const searchName = await request(app).get('/api/v1/projects?archived=all&search=Owned').set(authorization(developer.token));
    const searchKey = await request(app).get('/api/v1/projects?archived=all&search=MEM1').set(authorization(developer.token));
    const archived = await request(app).get('/api/v1/projects?archived=true').set(authorization(admin.token));
    const paginated = await request(app).get('/api/v1/projects?archived=all&page=1&limit=2').set(authorization(admin.token));

    expect(adminList.status).toBe(200);
    expect(adminList.body.data.length).toBe(4);
    expect(adminDefault.body.data.every((p: { isArchived: boolean }) => !p.isArchived)).toBe(true);
    expect(devList.body.data.map((p: { id: string }) => p.id)).toContain(owned.id);
    expect(devList.body.data.map((p: { id: string }) => p.id)).toContain(memberProject.id);
    expect(devList.body.data.map((p: { id: string }) => p.id)).not.toContain(foreign.id);
    expect(viewerList.status).toBe(200);
    expect(viewerList.body.data.map((p: { id: string }) => p.id)).toEqual([memberProject.id]);
    expect(searchName.body.data.map((p: { id: string }) => p.id)).toEqual([owned.id]);
    expect(searchKey.body.data.map((p: { id: string }) => p.id)).toEqual([memberProject.id]);
    expect(archived.body.data.every((p: { isArchived: boolean }) => p.isArchived)).toBe(true);
    expect(paginated.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
  });

  it('returns detail shapes and hides project existence from non-members', async () => {
    const admin = await session('admin', 'admin-detail@example.com');
    const owner = await session('developer', 'owner-detail@example.com');
    const member = await session('viewer', 'member-detail@example.com');
    const outsider = await session('developer', 'out-detail@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'DET1', members: [{ userId: member.user.id }] });

    const ownerResponse = await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(owner.token));
    const memberResponse = await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(member.token));
    const adminResponse = await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(admin.token));
    const outsiderResponse = await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(outsider.token));
    const unknownId = await request(app).get('/api/v1/projects/507f1f77bcf86cd799439011').set(authorization(owner.token));
    const badId = await request(app).get('/api/v1/projects/not-id').set(authorization(owner.token));

    expect(ownerResponse.body.data.project.myAccess).toBe('owner');
    expect(ownerResponse.body.data.project.owner).toEqual({
      id: owner.user.id,
      name: owner.user.name,
      email: owner.user.email,
    });
    expect(ownerResponse.body.data.project.members[0].user).toEqual({
      id: member.user.id,
      name: member.user.name,
      email: member.user.email,
      role: 'viewer',
    });
    expect(memberResponse.body.data.project.myAccess).toBe('member');
    expect(adminResponse.body.data.project.myAccess).toBe('admin');
    expect(outsiderResponse.status).toBe(404);
    expect(unknownId.status).toBe(404);
    expect(badId.status).toBe(400);
  });

  it('updates projects with owner/admin rules and logs changes', async () => {
    const owner = await session('developer', 'owner-update@example.com');
    const member = await session('developer', 'member-update@example.com');
    const admin = await session('admin', 'admin-update@example.com');
    const outsider = await session('developer', 'out-update@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'UPD1', members: [{ userId: member.user.id }] });

    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(owner.token)).send({ name: 'Updated Name' })).status).toBe(200);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(member.token)).send({ name: 'Valid Name' })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(outsider.token)).send({ name: 'Valid Name' })).status).toBe(404);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(admin.token)).send({ description: 'Admin update' })).status).toBe(200);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(owner.token)).send({ key: 'NEW1' })).status).toBe(400);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(owner.token)).send({})).status).toBe(400);
    expect(await ActivityLogModel.countDocuments({ action: 'project.updated' })).toBeGreaterThanOrEqual(1);
  });

  it('archives and unarchives projects and guards archived updates', async () => {
    const owner = await session('developer', 'owner-archive@example.com');
    const member = await session('developer', 'member-archive@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'ARC1', members: [{ userId: member.user.id }] });

    const archive = await request(app).post(`/api/v1/projects/${project.id}/archive`).set(authorization(owner.token));
    expect(archive.status).toBe(200);
    expect(archive.body.data.project.isArchived).toBe(true);
    expect(await ActivityLogModel.countDocuments({ action: 'project.archived', projectId: project.id })).toBe(1);
    expect((await request(app).post(`/api/v1/projects/${project.id}/archive`).set(authorization(owner.token))).status).toBe(409);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(owner.token)).send({ name: 'Blocked' })).status).toBe(409);
    expect((await request(app).post(`/api/v1/projects/${project.id}/archive`).set(authorization(member.token))).status).toBe(403);
    expect((await request(app).post(`/api/v1/projects/${project.id}/unarchive`).set(authorization(owner.token))).status).toBe(200);
    expect((await request(app).post(`/api/v1/projects/${project.id}/unarchive`).set(authorization(owner.token))).status).toBe(409);
  });

  it('adds and removes members and enforces access', async () => {
    const owner = await session('developer', 'owner-member@example.com');
    const member = await session('viewer', 'member-member@example.com');
    const devMember = await session('developer', 'dev-member@example.com');
    const plain = await session('developer', 'plain-member@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'MEMBR1' });

    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(owner.token)).send({ userId: member.user.id })).status).toBe(201);
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(owner.token)).send({ userId: devMember.user.id })).status).toBe(201);
    expect((await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(member.token))).body.data.project.myAccess).toBe('member');
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(owner.token)).send({ userId: member.user.id })).status).toBe(409);
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(owner.token)).send({ userId: owner.user.id })).status).toBe(409);
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(owner.token)).send({ userId: '507f1f77bcf86cd799439011' })).status).toBe(404);
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(devMember.token)).send({ userId: plain.user.id })).status).toBe(403);
    expect((await request(app).post(`/api/v1/projects/${project.id}/members`).set(authorization(plain.token)).send({ userId: member.user.id })).status).toBe(404);
    expect((await request(app).patch(`/api/v1/projects/${project.id}`).set(authorization(member.token)).send({ name: 'Blocked' })).status).toBe(403);

    expect((await request(app).delete(`/api/v1/projects/${project.id}/members/${member.user.id}`).set(authorization(owner.token))).status).toBe(200);
    expect((await request(app).get(`/api/v1/projects/${project.id}`).set(authorization(member.token))).status).toBe(404);
    expect((await request(app).delete(`/api/v1/projects/${project.id}/members/${member.user.id}`).set(authorization(owner.token))).status).toBe(404);
    expect(await ActivityLogModel.countDocuments({ action: 'project.member_added', projectId: project.id })).toBe(2);
    expect(await ActivityLogModel.countDocuments({ action: 'project.member_removed', projectId: project.id })).toBe(1);
  });

  it('deletes a project with cascade and keeps activity logs', async () => {
    const admin = await session('admin', 'admin-delete@example.com');
    const developer = await session('developer', 'dev-delete@example.com');
    const project = await createProject({ ownerId: developer.user.id, key: 'DEL1' });
    const other = await createProject({ ownerId: developer.user.id, key: 'DEL2' });
    await DeploymentModel.create({ projectId: project.id, environment: 'production', version: '1.0.0', triggeredById: developer.user.id });
    await DeploymentModel.create({ projectId: other.id, environment: 'production', version: '2.0.0', triggeredById: developer.user.id });
    await IncidentModel.create({ projectId: project.id, title: 'Delete incident', severity: 'high', reportedById: developer.user.id });
    await IncidentModel.create({ projectId: other.id, title: 'Keep incident', severity: 'low', reportedById: developer.user.id });

    expect((await request(app).delete(`/api/v1/projects/${project.id}`).set(authorization(developer.token))).status).toBe(403);
    expect((await request(app).delete('/api/v1/projects/507f1f77bcf86cd799439011').set(authorization(admin.token))).status).toBe(404);
    expect((await request(app).delete(`/api/v1/projects/${project.id}`).set(authorization(admin.token))).status).toBe(200);
    expect(await DeploymentModel.countDocuments({ projectId: project.id })).toBe(0);
    expect(await IncidentModel.countDocuments({ projectId: project.id })).toBe(0);
    expect(await DeploymentModel.countDocuments({ projectId: other.id })).toBe(1);
    expect(await IncidentModel.countDocuments({ projectId: other.id })).toBe(1);
    expect(await ActivityLogModel.countDocuments({ action: 'project.deleted', projectId: project.id })).toBe(1);
  });

  it('returns accessible project ID scopes directly', async () => {
    const admin = await session('admin', 'admin-access@example.com');
    const developer = await session('developer', 'dev-access@example.com');
    const owned = await createProject({ ownerId: developer.user.id, key: 'OWNACC1' });
    const memberProject = await createProject({ ownerId: admin.user.id, key: 'MEMACC1', members: [{ userId: developer.user.id }] });
    const { getAccessibleProjectIds } = await import('../src/modules/projects/projects.service');
    expect(await getAccessibleProjectIds({ id: admin.user.id, role: 'admin' })).toEqual({ all: true });
    const scope = await getAccessibleProjectIds({ id: developer.user.id, role: 'developer' });
    expect(scope.all).toBe(false);
    if (!scope.all) {
      expect(scope.ids.map((id) => id.toString()).sort()).toEqual([owned.id, memberProject.id].sort());
    }
  });
});
