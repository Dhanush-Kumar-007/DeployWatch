import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import type {
  ActivityAction,
  ActivityEntityType,
  DeploymentStatus,
  Environment,
  IncidentSeverity,
  IncidentStatus,
} from '../common/constants/enums';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { ActivityLogModel } from '../modules/activity/activity.model';
import { DeploymentModel } from '../modules/deployments/deployment.model';
import { IncidentModel } from '../modules/incidents/incident.model';
import { ProjectModel } from '../modules/projects/project.model';
import { UserModel } from '../modules/users/user.model';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomHex(rng: () => number, length: number): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars[Math.floor(rng() * chars.length)];
  }
  return result;
}

async function runSeed(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    console.error('Refusing to run seed script in production.');
    process.exit(1);
  }

  if (!process.argv.includes('--confirm')) {
    console.error('Refusing to run without --confirm. Usage: npm run seed -- --confirm');
    process.exit(1);
  }

  await connectDB(env.MONGODB_URI);
  console.log(`Target database: ${mongoose.connection.name}`);

  try {
    await Promise.all([
      ActivityLogModel.deleteMany({}),
      IncidentModel.deleteMany({}),
      DeploymentModel.deleteMany({}),
      ProjectModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash('Demo@12345', env.BCRYPT_SALT_ROUNDS);
    const [admin, dev, viewer] = await UserModel.create([
      {
        name: 'Demo Admin',
        email: 'admin@deploywatch.dev',
        password: passwordHash,
        role: 'admin',
      },
      {
        name: 'Demo Developer',
        email: 'dev@deploywatch.dev',
        password: passwordHash,
        role: 'developer',
      },
      {
        name: 'Demo Viewer',
        email: 'viewer@deploywatch.dev',
        password: passwordHash,
        role: 'viewer',
      },
    ]);

    const [pay, web, mob] = await ProjectModel.create([
      {
        name: 'Payments API',
        key: 'PAY',
        description: 'Core payment processing and ledger service',
        repositoryUrl: 'https://github.com/deploywatch/payments-api',
        ownerId: dev._id,
        members: [{ userId: viewer._id, addedAt: new Date() }],
      },
      {
        name: 'Web Storefront',
        key: 'WEB',
        description: 'Customer-facing storefront SPA and edge checkout',
        repositoryUrl: 'https://github.com/deploywatch/web-storefront',
        ownerId: dev._id,
        members: [{ userId: viewer._id, addedAt: new Date() }],
      },
      {
        name: 'Mobile App',
        key: 'MOB',
        description: 'iOS and Android backend gateway',
        repositoryUrl: 'https://github.com/deploywatch/mobile-gateway',
        ownerId: admin._id,
        members: [{ userId: dev._id, addedAt: new Date() }],
      },
    ]);

    const projects = [pay, web, mob];
    const actors = [dev, admin];
    const environments: Environment[] = ['development', 'staging', 'production'];
    const branches = ['main', 'release/v2', 'feat/checkout', 'hotfix/auth'];
    const rng = createRng(20261214);
    const now = Date.now();
    const dayMs = 86_400_000;

    const activityRows: Array<{
      actorId: mongoose.Types.ObjectId;
      projectId?: mongoose.Types.ObjectId;
      entityType: ActivityEntityType;
      entityId: mongoose.Types.ObjectId;
      action: ActivityAction;
      metadata: Record<string, unknown>;
      createdAt: Date;
    }> = [];

    for (const proj of projects) {
      activityRows.push({
        actorId: proj.ownerId,
        projectId: proj._id,
        entityType: 'project',
        entityId: proj._id,
        action: 'project.created',
        metadata: { key: proj.key },
        createdAt: new Date(now - 29 * dayMs),
      });
    }

    const deploymentInputs: Array<{
      projectId: mongoose.Types.ObjectId;
      environment: Environment;
      version: string;
      branch: string;
      commitSha: string;
      status: DeploymentStatus;
      triggeredById: mongoose.Types.ObjectId;
      notes: string;
      startedAt: Date;
      finishedAt?: Date;
      durationSeconds?: number;
    }> = [];

    for (let i = 0; i < 45; i += 1) {
      const project = projects[i % projects.length];
      const environment = environments[Math.floor(rng() * environments.length)];
      const actor = actors[i % actors.length];
      const daysAgo = Math.floor(rng() * 29);
      const startedAt = new Date(now - daysAgo * dayMs - Math.floor(rng() * 3600_000));

      let status: DeploymentStatus;
      if (i === 0 || i === 1) {
        status = 'in_progress';
      } else {
        const roll = rng();
        if (roll < 0.72) status = 'success';
        else if (roll < 0.88) status = 'failed';
        else status = 'rolled_back';
      }

      const durationSeconds =
        status === 'in_progress' ? undefined : 45 + Math.floor(rng() * 240);
      const finishedAt =
        durationSeconds !== undefined
          ? new Date(startedAt.getTime() + durationSeconds * 1000)
          : undefined;

      deploymentInputs.push({
        projectId: project._id,
        environment,
        version: `v2.${Math.floor(i / 10)}.${i % 10}`,
        branch: branches[Math.floor(rng() * branches.length)],
        commitSha: randomHex(rng, 7),
        status,
        triggeredById: actor._id,
        notes: `Automated ${environment} rollout #${i + 1}`,
        startedAt,
        finishedAt,
        durationSeconds,
      });
    }

    const deployments = await DeploymentModel.create(deploymentInputs);
    for (const dep of deployments) {
      activityRows.push({
        actorId: dep.triggeredById,
        projectId: dep.projectId,
        entityType: 'deployment',
        entityId: dep._id,
        action: 'deployment.created',
        metadata: { environment: dep.environment, version: dep.version },
        createdAt: dep.startedAt,
      });
      if (dep.status !== 'pending') {
        activityRows.push({
          actorId: dep.triggeredById,
          projectId: dep.projectId,
          entityType: 'deployment',
          entityId: dep._id,
          action: 'deployment.status_changed',
          metadata: { from: 'pending', to: dep.status },
          createdAt: dep.finishedAt ?? dep.startedAt,
        });
      }
    }

    const failedProdDeployments = deployments.filter(
      (d) => d.environment === 'production' && d.status === 'failed',
    );
    const linkedDep1 = failedProdDeployments[0] ?? deployments[2];
    const linkedDep2 = failedProdDeployments[1] ?? deployments[5];

    const incidentSeeds: Array<{
      projectId: mongoose.Types.ObjectId;
      deploymentId?: mongoose.Types.ObjectId;
      title: string;
      description: string;
      severity: IncidentSeverity;
      status: IncidentStatus;
      reportedById: mongoose.Types.ObjectId;
      assigneeId?: mongoose.Types.ObjectId;
      createdAt: Date;
      resolvedAt?: Date;
      updates: Array<{
        message: string;
        previousStatus?: IncidentStatus;
        status?: IncidentStatus;
        authorId: mongoose.Types.ObjectId;
        createdAt: Date;
      }>;
    }> = [
      {
        projectId: linkedDep1.projectId,
        deploymentId: linkedDep1._id,
        title: 'Checkout webhook timeouts after production rollout',
        description: 'Elevated 504 responses on payment confirmation webhooks.',
        severity: 'critical',
        status: 'resolved',
        reportedById: dev._id,
        assigneeId: admin._id,
        createdAt: new Date(now - 18 * dayMs),
        resolvedAt: new Date(now - 18 * dayMs + 55 * 60_000),
        updates: [
          {
            message: 'Investigating elevated gateway timeout metrics.',
            previousStatus: 'open',
            status: 'investigating',
            authorId: admin._id,
            createdAt: new Date(now - 18 * dayMs + 10 * 60_000),
          },
          {
            message: 'Rolled back faulty release and restored webhook queue.',
            previousStatus: 'investigating',
            status: 'resolved',
            authorId: admin._id,
            createdAt: new Date(now - 18 * dayMs + 55 * 60_000),
          },
        ],
      },
      {
        projectId: linkedDep2.projectId,
        deploymentId: linkedDep2._id,
        title: 'API gateway memory pressure in production',
        description: 'Container restarts observed under peak traffic.',
        severity: 'high',
        status: 'investigating',
        reportedById: admin._id,
        assigneeId: dev._id,
        createdAt: new Date(now - 2 * dayMs),
        updates: [
          {
            message: 'Captured heap snapshot and scaled replicas.',
            previousStatus: 'open',
            status: 'investigating',
            authorId: dev._id,
            createdAt: new Date(now - 2 * dayMs + 20 * 60_000),
          },
        ],
      },
      {
        projectId: pay._id,
        title: 'Idempotency cache eviction spike',
        description: 'Redis eviction rate crossed 5% threshold.',
        severity: 'medium',
        status: 'resolved',
        reportedById: dev._id,
        assigneeId: dev._id,
        createdAt: new Date(now - 12 * dayMs),
        resolvedAt: new Date(now - 12 * dayMs + 90 * 60_000),
        updates: [
          {
            message: 'Increased cache TTL buffer and cleared stale keys.',
            previousStatus: 'open',
            status: 'resolved',
            authorId: dev._id,
            createdAt: new Date(now - 12 * dayMs + 90 * 60_000),
          },
        ],
      },
      {
        projectId: web._id,
        title: 'CDN stale asset headers on storefront',
        description: 'Static bundle served with outdated cache-control header.',
        severity: 'low',
        status: 'resolved',
        reportedById: dev._id,
        createdAt: new Date(now - 9 * dayMs),
        resolvedAt: new Date(now - 9 * dayMs + 35 * 60_000),
        updates: [
          {
            message: 'Purged edge cache and verified new manifest.',
            previousStatus: 'open',
            status: 'resolved',
            authorId: dev._id,
            createdAt: new Date(now - 9 * dayMs + 35 * 60_000),
          },
        ],
      },
      {
        projectId: mob._id,
        title: 'Push notification worker queue delay',
        description: 'APNs delivery delayed by 3 minutes.',
        severity: 'medium',
        status: 'mitigated',
        reportedById: admin._id,
        assigneeId: dev._id,
        createdAt: new Date(now - 4 * dayMs),
        updates: [
          {
            message: 'Added extra worker concurrency; monitoring backlog drain.',
            previousStatus: 'open',
            status: 'mitigated',
            authorId: dev._id,
            createdAt: new Date(now - 4 * dayMs + 30 * 60_000),
          },
        ],
      },
      {
        projectId: pay._id,
        title: 'Currency conversion fallback triggered',
        description: 'Primary FX provider returned intermittent 429s.',
        severity: 'high',
        status: 'open',
        reportedById: dev._id,
        createdAt: new Date(now - 1 * dayMs),
        updates: [],
      },
      {
        projectId: web._id,
        title: 'Checkout form validation latency',
        description: 'Address lookup endpoint averaging 900ms.',
        severity: 'low',
        status: 'open',
        reportedById: dev._id,
        createdAt: new Date(now - 3 * dayMs),
        updates: [],
      },
      {
        projectId: mob._id,
        title: 'OAuth token refresh spike on iOS v2.1',
        description: 'Duplicate refresh calls from background sync.',
        severity: 'medium',
        status: 'resolved',
        reportedById: admin._id,
        assigneeId: admin._id,
        createdAt: new Date(now - 22 * dayMs),
        resolvedAt: new Date(now - 22 * dayMs + 120 * 60_000),
        updates: [
          {
            message: 'Rate-limited duplicate refresh bursts at edge.',
            previousStatus: 'open',
            status: 'resolved',
            authorId: admin._id,
            createdAt: new Date(now - 22 * dayMs + 120 * 60_000),
          },
        ],
      },
    ];

    const incidents = await IncidentModel.create(incidentSeeds);
    for (const inc of incidents) {
      activityRows.push({
        actorId: inc.reportedById,
        projectId: inc.projectId,
        entityType: 'incident',
        entityId: inc._id,
        action: 'incident.created',
        metadata: { severity: inc.severity, title: inc.title },
        createdAt: inc.createdAt ?? new Date(),
      });
      for (const update of inc.updates) {
        if (update.status) {
          activityRows.push({
            actorId: update.authorId,
            projectId: inc.projectId,
            entityType: 'incident',
            entityId: inc._id,
            action: 'incident.status_changed',
            metadata: { from: update.previousStatus, to: update.status },
            createdAt: update.createdAt,
          });
        }
      }
    }

    await ActivityLogModel.insertMany(activityRows);

    console.log('Seed complete:');
    console.log(`- Users: 3`);
    console.log(`- Projects: ${projects.length}`);
    console.log(`- Deployments: ${deployments.length}`);
    console.log(`- Incidents: ${incidents.length}`);
    console.log(`- Activity logs: ${activityRows.length}`);
    console.log('Demo credentials (password: Demo@12345):');
    console.log('  admin@deploywatch.dev (admin)');
    console.log('  dev@deploywatch.dev (developer)');
    console.log('  viewer@deploywatch.dev (viewer)');
  } finally {
    await disconnectDB();
  }
}

runSeed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
