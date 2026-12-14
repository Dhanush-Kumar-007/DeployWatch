import request from 'supertest';
import { createApp } from '../src/app';
import { logActivity } from '../src/modules/activity/activity.service';
import { DeploymentModel } from '../src/modules/deployments/deployment.model';
import { IncidentModel } from '../src/modules/incidents/incident.model';
import { createProject, createUser } from './setup/factories';
import { useTestDb } from './setup/mongo-memory';
import { authorization, login } from './setup/testHelpers';

useTestDb();

describe('dashboard', () => {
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

  it('rejects unauthenticated requests and returns empty summary for user with no projects', async () => {
    expect((await request(app).get('/api/v1/dashboard/summary')).status).toBe(401);

    const loner = await session('developer', 'loner-dash@example.com');
    const response = await request(app)
      .get('/api/v1/dashboard/summary')
      .set(authorization(loner.token));

    expect(response.status).toBe(200);
    expect(response.body.data.totals).toEqual({
      projects: 0,
      deployments30d: 0,
      openIncidents: 0,
      successRate30d: null,
    });
    expect(response.body.data.recentDeployments).toEqual([]);
    expect(response.body.data.recentIncidents).toEqual([]);
    expect(response.body.data.recentActivity).toEqual([]);
  });

  it('scopes dashboard summary by role, excludes archived projects from totals, and caps recent lists', async () => {
    const admin = await session('admin', 'admin-dash@example.com');
    const dev = await session('developer', 'dev-dash@example.com');
    const viewer = await session('viewer', 'viewer-dash@example.com');

    const devProject = await createProject({
      ownerId: dev.user.id,
      key: 'DSH1',
      name: 'Dash One',
      members: [{ userId: viewer.user.id }],
    });
    await createProject({
      ownerId: dev.user.id,
      key: 'DSHA',
      name: 'Dash Archived',
      isArchived: true,
    });
    const adminProject = await createProject({
      ownerId: admin.user.id,
      key: 'DSH2',
      name: 'Dash Two',
    });

    const now = Date.now();
    for (let i = 0; i < 6; i += 1) {
      await DeploymentModel.create({
        projectId: devProject.id,
        triggeredById: dev.user.id,
        environment: 'production',
        version: `1.0.${i}`,
        status: i === 0 ? 'failed' : 'success',
        startedAt: new Date(now - i * 60_000),
      });
      await IncidentModel.create({
        projectId: devProject.id,
        reportedById: dev.user.id,
        title: `Incident number ${i}`,
        severity: i === 0 ? 'critical' : 'medium',
        status: i === 5 ? 'resolved' : 'open',
        createdAt: new Date(now - i * 60_000),
      });
    }

    for (let i = 0; i < 9; i += 1) {
      await logActivity({
        actorId: dev.user.id,
        projectId: devProject.id,
        entityType: 'project',
        entityId: devProject.id,
        action: 'project.updated',
        metadata: { step: i },
      });
    }

    await DeploymentModel.create({
      projectId: adminProject.id,
      triggeredById: admin.user.id,
      environment: 'staging',
      version: '9.0.0',
      status: 'success',
    });

    const adminRes = await request(app)
      .get('/api/v1/dashboard/summary')
      .set(authorization(admin.token));
    const devRes = await request(app)
      .get('/api/v1/dashboard/summary')
      .set(authorization(dev.token));
    const viewerRes = await request(app)
      .get('/api/v1/dashboard/summary')
      .set(authorization(viewer.token));

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.totals.projects).toBe(2);
    expect(adminRes.body.data.totals.deployments30d).toBe(7);

    expect(devRes.status).toBe(200);
    expect(devRes.body.data.totals.projects).toBe(1);
    expect(devRes.body.data.totals.deployments30d).toBe(6);
    expect(devRes.body.data.totals.openIncidents).toBe(5);
    expect(devRes.body.data.totals.successRate30d).toBe(83.3);
    expect(devRes.body.data.recentDeployments).toHaveLength(5);
    expect(devRes.body.data.recentDeployments[0].version).toBe('1.0.0');
    expect(devRes.body.data.recentDeployments[0].projectKey).toBe('DSH1');
    expect(devRes.body.data.recentIncidents).toHaveLength(5);
    expect(devRes.body.data.recentIncidents[0].title).toBe('Incident number 0');
    expect(devRes.body.data.recentActivity).toHaveLength(8);

    expect(viewerRes.status).toBe(200);
    expect(viewerRes.body.data.totals.projects).toBe(1);
    expect(viewerRes.body.data.totals.deployments30d).toBe(6);
  });
});
