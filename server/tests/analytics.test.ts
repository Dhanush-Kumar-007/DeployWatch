import request from 'supertest';
import { createApp } from '../src/app';
import { DeploymentModel } from '../src/modules/deployments/deployment.model';
import { IncidentModel } from '../src/modules/incidents/incident.model';
import { createProject, createUser } from './setup/factories';
import { useTestDb } from './setup/mongo-memory';
import { authorization, login } from './setup/testHelpers';

useTestDb();

describe('analytics', () => {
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

  it('validates auth, days enum, projectId format, and project access', async () => {
    const owner = await session('developer', 'owner-ana@example.com');
    const outsider = await session('developer', 'out-ana@example.com');
    const project = await createProject({ ownerId: owner.user.id, key: 'ANA1' });

    expect((await request(app).get('/api/v1/analytics/overview')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/v1/analytics/overview?days=14')
          .set(authorization(owner.token))
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/api/v1/analytics/overview?projectId=bad-id')
          .set(authorization(owner.token))
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .get(`/api/v1/analytics/overview?projectId=${project.id}`)
          .set(authorization(outsider.token))
      ).status,
    ).toBe(404);
  });

  it('returns zero-filled ranges for 7, 30, and 90 days and null metrics when empty', async () => {
    const dev = await session('developer', 'empty-ana@example.com');
    await createProject({ ownerId: dev.user.id, key: 'ANAE' });

    const def = await request(app)
      .get('/api/v1/analytics/overview')
      .set(authorization(dev.token));
    const seven = await request(app)
      .get('/api/v1/analytics/overview?days=7')
      .set(authorization(dev.token));
    const ninety = await request(app)
      .get('/api/v1/analytics/overview?days=90')
      .set(authorization(dev.token));

    expect(def.status).toBe(200);
    expect(def.body.data.range.days).toBe(30);
    expect(def.body.data.deploymentFrequency).toHaveLength(30);
    expect(def.body.data.incidents.openedByDay).toHaveLength(30);
    expect(def.body.data.deploymentSummary.successRate).toBeNull();
    expect(def.body.data.incidents.mttrMinutes).toBeNull();
    expect(def.body.data.deploymentsByEnvironment).toHaveLength(3);

    expect(seven.body.data.deploymentFrequency).toHaveLength(7);
    expect(ninety.body.data.deploymentFrequency).toHaveLength(90);
  });

  it('computes successRate, MTTR, environment breakdown, range filtering, and project scoping', async () => {
    const dev = await session('developer', 'math-ana@example.com');
    const outsider = await session('developer', 'math-out@example.com');
    const p1 = await createProject({ ownerId: dev.user.id, key: 'ANM1' });
    const p2 = await createProject({ ownerId: dev.user.id, key: 'ANM2' });
    const foreign = await createProject({ ownerId: outsider.user.id, key: 'ANMF' });

    const now = Date.now();
    const dayMs = 86_400_000;

    await DeploymentModel.create([
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'production', version: '1', status: 'success', startedAt: new Date(now - dayMs) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'production', version: '2', status: 'success', startedAt: new Date(now - dayMs) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'staging', version: '3', status: 'success', startedAt: new Date(now - 2 * dayMs) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'staging', version: '4', status: 'failed', startedAt: new Date(now - 2 * dayMs) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'development', version: '5', status: 'rolled_back', startedAt: new Date(now - 3 * dayMs) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'development', version: '6', status: 'in_progress', startedAt: new Date(now) },
      { projectId: p1.id, triggeredById: dev.user.id, environment: 'production', version: 'old', status: 'failed', startedAt: new Date(now - 45 * dayMs) },
      { projectId: p2.id, triggeredById: dev.user.id, environment: 'production', version: 'p2', status: 'success', startedAt: new Date(now - dayMs) },
      { projectId: foreign.id, triggeredById: outsider.user.id, environment: 'production', version: 'f1', status: 'failed', startedAt: new Date(now - dayMs) },
    ]);

    await IncidentModel.create([
      {
        projectId: p1.id,
        reportedById: dev.user.id,
        title: 'Resolved in 30m',
        severity: 'high',
        status: 'resolved',
        createdAt: new Date(now - 2 * dayMs),
        resolvedAt: new Date(now - 2 * dayMs + 30 * 60_000),
      },
      {
        projectId: p1.id,
        reportedById: dev.user.id,
        title: 'Resolved in 60m',
        severity: 'critical',
        status: 'resolved',
        createdAt: new Date(now - dayMs),
        resolvedAt: new Date(now - dayMs + 60 * 60_000),
      },
      {
        projectId: p1.id,
        reportedById: dev.user.id,
        title: 'Still open',
        severity: 'low',
        status: 'open',
        createdAt: new Date(now),
      },
      {
        projectId: foreign.id,
        reportedById: outsider.user.id,
        title: 'Foreign incident',
        severity: 'critical',
        status: 'open',
        createdAt: new Date(now),
      },
    ]);

    const p1Only = await request(app)
      .get(`/api/v1/analytics/overview?projectId=${p1.id}&days=30`)
      .set(authorization(dev.token));

    expect(p1Only.status).toBe(200);
    expect(p1Only.body.data.deploymentSummary).toEqual({
      total: 6,
      success: 3,
      failed: 1,
      rolledBack: 1,
      inProgressOrPending: 1,
      successRate: 60,
    });
    expect(p1Only.body.data.deploymentsByEnvironment).toEqual([
      { environment: 'development', total: 2, success: 0, failed: 0 },
      { environment: 'staging', total: 2, success: 1, failed: 1 },
      { environment: 'production', total: 2, success: 2, failed: 0 },
    ]);
    expect(p1Only.body.data.incidents.opened).toBe(3);
    expect(p1Only.body.data.incidents.resolved).toBe(2);
    expect(p1Only.body.data.incidents.openNow).toBe(1);
    expect(p1Only.body.data.incidents.mttrMinutes).toBe(45);

    const allDev = await request(app)
      .get('/api/v1/analytics/overview?days=30')
      .set(authorization(dev.token));
    expect(allDev.status).toBe(200);
    expect(allDev.body.data.deploymentSummary.total).toBe(7);
    expect(allDev.body.data.incidents.openNow).toBe(1);
  });
});
