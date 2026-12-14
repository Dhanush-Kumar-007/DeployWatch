import request from 'supertest';
import { createApp } from '../src/app';
import { ActivityLogModel } from '../src/modules/activity/activity.model';
import { createDeployment, createProject, createUser } from './setup/factories';
import { useTestDb } from './setup/mongo-memory';
import { authorization, login } from './setup/testHelpers';

useTestDb();

describe('deployments', () => {
  const app = createApp();

  async function session(role: 'admin' | 'developer' | 'viewer', email: string) {
    const user = await createUser({
      role,
      email,
      password: 'Passw0rdOK',
      name: `${role} User`,
    });
    const loggedIn = await login(app, email, 'Passw0rdOK');
    return { user, token: loggedIn.accessToken };
  }

  it('creates deployments for members/owners and enforces roles, archiving, and validation', async () => {
    const owner = await session('developer', 'owner-dep-create@example.com');
    const viewer = await session('viewer', 'viewer-dep-create@example.com');
    const outsider = await session('developer', 'out-dep-create@example.com');
    const project = await createProject({
      ownerId: owner.user.id,
      key: 'DEP1',
      members: [{ userId: viewer.user.id }],
    });
    const archived = await createProject({
      ownerId: owner.user.id,
      key: 'DEPA1',
      isArchived: true,
    });

    const created = await request(app)
      .post('/api/v1/deployments')
      .set(authorization(owner.token))
      .send({
        projectId: project.id,
        environment: 'production',
        version: 'v1.0.0',
        commitSha: 'a1b2c3d',
        notes: 'Initial release',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.deployment.status).toBe('pending');
    expect(created.body.data.deployment.branch).toBe('main');
    expect(created.body.data.deployment.triggeredBy.id).toBe(owner.user.id);
    expect(created.body.data.deployment.createdAt).toBeTruthy();
    expect(created.body.data.deployment).not.toHaveProperty('_id');

    expect(
      (
        await request(app).post('/api/v1/deployments').send({
          projectId: project.id,
          environment: 'staging',
          version: 'v1.0.1',
        })
      ).status,
    ).toBe(401);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(viewer.token))
          .send({
            projectId: project.id,
            environment: 'staging',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(403);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(outsider.token))
          .send({
            projectId: project.id,
            environment: 'staging',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(owner.token))
          .send({
            projectId: archived.id,
            environment: 'staging',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(409);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(owner.token))
          .send({
            projectId: project.id,
            environment: 'qa',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(owner.token))
          .send({
            projectId: '507f1f77bcf86cd799439011',
            environment: 'staging',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(owner.token))
          .send({
            projectId: 'not-an-id',
            environment: 'staging',
            version: 'v1.0.1',
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/v1/deployments')
          .set(authorization(owner.token))
          .send({
            projectId: project.id,
            environment: 'staging',
            version: 'v1.0.1',
            triggeredById: viewer.user.id,
          })
      ).status,
    ).toBe(400);

    expect(
      await ActivityLogModel.countDocuments({
        action: 'deployment.created',
        projectId: project.id,
      }),
    ).toBe(1);
  });

  it('lists deployments scoped by project access and filters by project, environment, status, and pagination', async () => {
    const admin = await session('admin', 'admin-dep-list@example.com');
    const dev = await session('developer', 'dev-dep-list@example.com');
    const outsider = await session('developer', 'out-dep-list@example.com');

    const p1 = await createProject({ ownerId: dev.user.id, key: 'DL1' });
    const p2 = await createProject({ ownerId: outsider.user.id, key: 'DL2' });

    await createDeployment({
      projectId: p1.id,
      triggeredById: dev.user.id,
      environment: 'production',
      status: 'success',
      version: '1.0.0',
    });
    await createDeployment({
      projectId: p1.id,
      triggeredById: dev.user.id,
      environment: 'staging',
      status: 'pending',
      version: '1.1.0',
    });
    await createDeployment({
      projectId: p2.id,
      triggeredById: outsider.user.id,
      environment: 'production',
      status: 'failed',
      version: '2.0.0',
    });

    const adminList = await request(app)
      .get('/api/v1/deployments')
      .set(authorization(admin.token));
    const devList = await request(app)
      .get('/api/v1/deployments')
      .set(authorization(dev.token));
    const filtered = await request(app)
      .get(`/api/v1/deployments?projectId=${p1.id}&environment=production&status=success`)
      .set(authorization(dev.token));
    const forbiddenProject = await request(app)
      .get(`/api/v1/deployments?projectId=${p2.id}`)
      .set(authorization(dev.token));
    const paginated = await request(app)
      .get('/api/v1/deployments?page=1&limit=2')
      .set(authorization(admin.token));
    const sorted = await request(app)
      .get('/api/v1/deployments?sortBy=version&sortOrder=asc')
      .set(authorization(admin.token));

    expect(adminList.status).toBe(200);
    expect(adminList.body.data).toHaveLength(3);
    expect(devList.body.data).toHaveLength(2);
    expect(devList.body.data.every((item: { projectId: string }) => item.projectId === p1.id)).toBe(true);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].version).toBe('1.0.0');
    expect(forbiddenProject.status).toBe(404);
    expect(paginated.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect(sorted.status).toBe(200);
    expect(sorted.body.data.map((d: { version: string }) => d.version)).toEqual([
      '1.0.0',
      '1.1.0',
      '2.0.0',
    ]);
  });

  it('retrieves, updates, transitions status lifecycle, and deletes deployments', async () => {
    const owner = await session('developer', 'owner-dep-ops@example.com');
    const viewer = await session('viewer', 'viewer-dep-ops@example.com');
    const outsider = await session('developer', 'out-dep-ops@example.com');
    const project = await createProject({
      ownerId: owner.user.id,
      key: 'DEPOPS1',
      members: [{ userId: viewer.user.id }],
    });
    const deployment = await createDeployment({
      projectId: project.id,
      triggeredById: owner.user.id,
      environment: 'staging',
      version: '1.0.0',
    });

    const detail = await request(app)
      .get(`/api/v1/deployments/${deployment.id}`)
      .set(authorization(viewer.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.deployment.id).toBe(deployment.id);

    expect(
      (
        await request(app)
          .get(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(outsider.token))
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get('/api/v1/deployments/bad-id')
          .set(authorization(owner.token))
      ).status,
    ).toBe(400);

    const updated = await request(app)
      .patch(`/api/v1/deployments/${deployment.id}`)
      .set(authorization(owner.token))
      .send({ version: '1.0.1', notes: 'Hotfix' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.deployment.version).toBe('1.0.1');

    expect(
      (
        await request(app)
          .patch(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(viewer.token))
          .send({ notes: 'Blocked' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(owner.token))
          .send({})
      ).status,
    ).toBe(400);

    expect(
      (
        await request(app)
          .patch(`/api/v1/deployments/${deployment.id}/status`)
          .set(authorization(owner.token))
          .send({ status: 'rolled_back' })
      ).status,
    ).toBe(422);

    const inProgress = await request(app)
      .patch(`/api/v1/deployments/${deployment.id}/status`)
      .set(authorization(owner.token))
      .send({ status: 'in_progress' });
    expect(inProgress.status).toBe(200);
    expect(inProgress.body.data.deployment.status).toBe('in_progress');

    const succeeded = await request(app)
      .patch(`/api/v1/deployments/${deployment.id}/status`)
      .set(authorization(owner.token))
      .send({ status: 'success' });
    expect(succeeded.status).toBe(200);
    expect(succeeded.body.data.deployment.status).toBe('success');
    expect(succeeded.body.data.deployment.finishedAt).toBeTruthy();
    expect(typeof succeeded.body.data.deployment.durationSeconds).toBe('number');

    const rolledBack = await request(app)
      .patch(`/api/v1/deployments/${deployment.id}/status`)
      .set(authorization(owner.token))
      .send({ status: 'rolled_back' });
    expect(rolledBack.status).toBe(200);

    expect(
      (
        await request(app)
          .patch(`/api/v1/deployments/${deployment.id}/status`)
          .set(authorization(owner.token))
          .send({ status: 'in_progress' })
      ).status,
    ).toBe(422);

    expect(
      (
        await request(app)
          .delete(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(viewer.token))
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(outsider.token))
      ).status,
    ).toBe(404);

    const deleted = await request(app)
      .delete(`/api/v1/deployments/${deployment.id}`)
      .set(authorization(owner.token));
    expect(deleted.status).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/deployments/${deployment.id}`)
          .set(authorization(owner.token))
      ).status,
    ).toBe(404);

    expect(
      await ActivityLogModel.countDocuments({
        action: 'deployment.status_changed',
        entityId: deployment._id,
      }),
    ).toBe(3);
    expect(
      await ActivityLogModel.countDocuments({
        action: 'deployment.deleted',
        entityId: deployment._id,
      }),
    ).toBe(1);
  });
});
