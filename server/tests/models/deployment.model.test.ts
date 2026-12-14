import { Types } from 'mongoose';
import { DeploymentModel } from '../../src/modules/deployments/deployment.model';
import { useTestDb } from '../setup/mongo-memory';

useTestDb();

beforeAll(async () => {
  await DeploymentModel.init();
});

describe('Deployment model', () => {
  const validDeployment = () => ({
    projectId: new Types.ObjectId(),
    environment: 'staging' as const,
    version: 'v1.2.3',
    triggeredById: new Types.ObjectId(),
  });

  it('creates a deployment with status, branch, and start-time defaults', async () => {
    const deployment = await DeploymentModel.create(validDeployment());

    expect(deployment.status).toBe('pending');
    expect(deployment.branch).toBe('main');
    expect(deployment.startedAt).toBeInstanceOf(Date);
  });

  it('rejects invalid environment, status, commit SHA, and missing fields', async () => {
    await expect(
      new DeploymentModel({
        ...validDeployment(),
        environment: 'qa' as never,
      }).validate(),
    ).rejects.toThrow();
    await expect(
      new DeploymentModel({
        ...validDeployment(),
        status: 'unknown' as never,
      }).validate(),
    ).rejects.toThrow();
    await expect(
      new DeploymentModel({
        ...validDeployment(),
        commitSha: 'not-a-commit',
      }).validate(),
    ).rejects.toThrow();
    await expect(new DeploymentModel({}).validate()).rejects.toThrow();
  });

  it('creates the required compound indexes', async () => {
    const indexes = await DeploymentModel.collection.indexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));

    expect(keys).toContain(
      JSON.stringify({ projectId: 1, startedAt: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ projectId: 1, environment: 1, status: 1 }),
    );
    expect(keys).toContain(JSON.stringify({ status: 1, startedAt: -1 }));
  });
});
