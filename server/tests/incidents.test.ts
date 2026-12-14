import request from 'supertest';
import { createApp } from '../src/app';
import { ActivityLogModel } from '../src/modules/activity/activity.model';
import {
  createDeployment,
  createIncident,
  createProject,
  createUser,
} from './setup/factories';
import { useTestDb } from './setup/mongo-memory';
import { authorization, login } from './setup/testHelpers';

useTestDb();

describe('incidents', () => {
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

  it('creates incidents with optional deployment/assignee and enforces project access', async () => {
    const owner = await session('developer', 'owner-inc-create@example.com');
    const assignee = await session('developer', 'assignee-inc@example.com');
    const viewer = await session('viewer', 'viewer-inc-create@example.com');
    const outsider = await session('developer', 'out-inc-create@example.com');

    const project = await createProject({
      ownerId: owner.user.id,
      key: 'INC1',
      members: [{ userId: viewer.user.id }, { userId: assignee.user.id }],
    });
    const otherProject = await createProject({
      ownerId: outsider.user.id,
      key: 'INC2',
    });
    const deployment = await createDeployment({
      projectId: project.id,
      triggeredById: owner.user.id,
    });
    const foreignDeployment = await createDeployment({
      projectId: otherProject.id,
      triggeredById: outsider.user.id,
    });

    const created = await request(app)
      .post('/api/v1/incidents')
      .set(authorization(owner.token))
      .send({
        projectId: project.id,
        deploymentId: deployment.id,
        title: 'API latency spike in production',
        description: 'p99 latency exceeded 2s',
        severity: 'critical',
        assigneeId: assignee.user.id,
      });

    expect(created.status).toBe(201);
    expect(created.body.data.incident.status).toBe('open');
    expect(created.body.data.incident.severity).toBe('critical');
    expect(created.body.data.incident.deploymentId).toBe(deployment.id);
    expect(created.body.data.incident.assignee.id).toBe(assignee.user.id);
    expect(created.body.data.incident.updates).toEqual([]);
    expect(created.body.data.incident).not.toHaveProperty('_id');

    expect(
      (
        await request(app)
          .post('/api/v1/incidents')
          .set(authorization(owner.token))
          .send({
            projectId: project.id,
            deploymentId: foreignDeployment.id,
            title: 'Foreign deployment link',
            severity: 'high',
          })
      ).status,
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/v1/incidents')
          .set(authorization(viewer.token))
          .send({
            projectId: project.id,
            title: 'Viewer blocked',
            severity: 'low',
          })
      ).status,
    ).toBe(403);

    expect(
      (
        await request(app)
          .post('/api/v1/incidents')
          .set(authorization(outsider.token))
          .send({
            projectId: project.id,
            title: 'Outsider blocked',
            severity: 'low',
          })
      ).status,
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/v1/incidents')
          .set(authorization(owner.token))
          .send({
            projectId: project.id,
            title: 'Bad severity incident',
            severity: 'urgent',
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/v1/incidents')
          .set(authorization(owner.token))
          .send({
            projectId: project.id,
            title: 'Mass assign attempt',
            severity: 'low',
            reportedById: viewer.user.id,
          })
      ).status,
    ).toBe(400);

    expect(
      await ActivityLogModel.countDocuments({
        action: 'incident.created',
        projectId: project.id,
      }),
    ).toBe(1);
  });

  it('lists incidents scoped by access and filters by severity, status, and project', async () => {
    const admin = await session('admin', 'admin-inc-list@example.com');
    const dev = await session('developer', 'dev-inc-list@example.com');
    const outsider = await session('developer', 'out-inc-list@example.com');

    const p1 = await createProject({ ownerId: dev.user.id, key: 'INCL1' });
    const p2 = await createProject({ ownerId: outsider.user.id, key: 'INCL2' });

    await createIncident({
      projectId: p1.id,
      reportedById: dev.user.id,
      severity: 'critical',
      status: 'open',
      title: 'Database unreachable',
    });
    await createIncident({
      projectId: p1.id,
      reportedById: dev.user.id,
      severity: 'low',
      status: 'investigating',
      title: 'Minor UI glitch',
    });
    await createIncident({
      projectId: p2.id,
      reportedById: outsider.user.id,
      severity: 'critical',
      status: 'open',
      title: 'Foreign incident',
    });

    const adminList = await request(app)
      .get('/api/v1/incidents')
      .set(authorization(admin.token));
    const devList = await request(app)
      .get('/api/v1/incidents')
      .set(authorization(dev.token));
    const filtered = await request(app)
      .get(`/api/v1/incidents?projectId=${p1.id}&severity=critical&status=open`)
      .set(authorization(dev.token));
    const foreignFilter = await request(app)
      .get(`/api/v1/incidents?projectId=${p2.id}`)
      .set(authorization(dev.token));
    const sorted = await request(app)
      .get('/api/v1/incidents?sortBy=status&sortOrder=asc')
      .set(authorization(admin.token));

    expect(adminList.status).toBe(200);
    expect(adminList.body.data).toHaveLength(3);
    expect(devList.body.data).toHaveLength(2);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].title).toBe('Database unreachable');
    expect(foreignFilter.status).toBe(404);
    expect(sorted.status).toBe(200);
    expect(sorted.body.data[0].status).toBe('investigating');
  });

  it('updates incidents, maintains timeline on status changes and updates, and deletes incidents', async () => {
    const owner = await session('developer', 'owner-inc-ops@example.com');
    const viewer = await session('viewer', 'viewer-inc-ops@example.com');
    const outsider = await session('developer', 'out-inc-ops@example.com');
    const project = await createProject({
      ownerId: owner.user.id,
      key: 'INCOPS1',
      members: [{ userId: viewer.user.id }],
    });
    const incident = await createIncident({
      projectId: project.id,
      reportedById: owner.user.id,
      severity: 'medium',
      title: 'Queue backlog increasing',
    });

    const detail = await request(app)
      .get(`/api/v1/incidents/${incident.id}`)
      .set(authorization(viewer.token));
    expect(detail.status).toBe(200);

    expect(
      (
        await request(app)
          .get(`/api/v1/incidents/${incident.id}`)
          .set(authorization(outsider.token))
      ).status,
    ).toBe(404);

    const updated = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(authorization(owner.token))
      .send({ severity: 'high', title: 'Queue backlog critical' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.incident.severity).toBe('high');

    const investigating = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/status`)
      .set(authorization(owner.token))
      .send({ status: 'investigating', message: 'Checking worker logs' });
    expect(investigating.status).toBe(200);
    expect(investigating.body.data.incident.status).toBe('investigating');
    expect(investigating.body.data.incident.updates).toHaveLength(1);
    expect(investigating.body.data.incident.updates[0]).toMatchObject({
      previousStatus: 'open',
      status: 'investigating',
      authorId: owner.user.id,
      message: 'Checking worker logs',
    });
    expect(investigating.body.data.incident.updates[0].createdAt).toBeTruthy();

    const timelineUpdate = await request(app)
      .post(`/api/v1/incidents/${incident.id}/updates`)
      .set(authorization(owner.token))
      .send({ message: 'Scaled up consumer replicas', status: 'mitigated' });
    expect(timelineUpdate.status).toBe(201);
    expect(timelineUpdate.body.data.incident.status).toBe('mitigated');
    expect(timelineUpdate.body.data.incident.updates).toHaveLength(2);

    const resolved = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/status`)
      .set(authorization(owner.token))
      .send({ status: 'resolved' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.data.incident.updates).toHaveLength(3);

    expect(
      (
        await request(app)
          .patch(`/api/v1/incidents/${incident.id}/status`)
          .set(authorization(owner.token))
          .send({ status: 'open' })
      ).status,
    ).toBe(422);

    expect(
      (
        await request(app)
          .delete(`/api/v1/incidents/${incident.id}`)
          .set(authorization(viewer.token))
      ).status,
    ).toBe(403);

    const deleted = await request(app)
      .delete(`/api/v1/incidents/${incident.id}`)
      .set(authorization(owner.token));
    expect(deleted.status).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/incidents/${incident.id}`)
          .set(authorization(owner.token))
      ).status,
    ).toBe(404);

    expect(
      await ActivityLogModel.countDocuments({
        action: 'incident.status_changed',
        entityId: incident._id,
      }),
    ).toBe(3);
    expect(
      await ActivityLogModel.countDocuments({
        action: 'incident.deleted',
        entityId: incident._id,
      }),
    ).toBe(1);
  });
});
