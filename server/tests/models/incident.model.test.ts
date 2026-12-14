import { Types } from 'mongoose';
import { IncidentModel } from '../../src/modules/incidents/incident.model';
import { useTestDb } from '../setup/mongo-memory';

useTestDb();

beforeAll(async () => {
  await IncidentModel.init();
});

describe('Incident model', () => {
  const validIncident = () => ({
    projectId: new Types.ObjectId(),
    title: 'Production outage',
    severity: 'high' as const,
    reportedById: new Types.ObjectId(),
  });

  it('creates an incident with status and updates defaults', async () => {
    const incident = await IncidentModel.create(validIncident());

    expect(incident.status).toBe('open');
    expect(incident.updates).toHaveLength(0);
    expect(incident.deploymentId).toBeUndefined();
  });

  it('rejects invalid severity and incomplete updates', async () => {
    await expect(
      new IncidentModel({
        ...validIncident(),
        severity: 'urgent' as never,
      }).validate(),
    ).rejects.toThrow();

    const incident = new IncidentModel({
      ...validIncident(),
      updates: [{ message: 'Status changed' }],
    });
    await expect(incident.validate()).rejects.toThrow();
  });

  it('creates all incident indexes', async () => {
    const indexes = await IncidentModel.collection.indexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));

    expect(keys).toContain(
      JSON.stringify({ projectId: 1, status: 1, createdAt: -1 }),
    );
    expect(keys).toContain(JSON.stringify({ projectId: 1, severity: 1 }));
    expect(keys).toContain(JSON.stringify({ assigneeId: 1 }));
    expect(keys).toContain(JSON.stringify({ deploymentId: 1 }));
  });
});
