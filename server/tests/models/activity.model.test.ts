import { Types } from 'mongoose';
import { ActivityLogModel } from '../../src/modules/activity/activity.model';
import { useTestDb } from '../setup/mongo-memory';

useTestDb();

describe('ActivityLog model', () => {
  it('creates a valid append-only entry with metadata defaults', async () => {
    const activity = await ActivityLogModel.create({
      actorId: new Types.ObjectId(),
      entityType: 'project',
      entityId: new Types.ObjectId(),
      action: 'project.created',
    });
    const json = activity.toJSON();

    expect(activity.metadata).toEqual({});
    expect(activity.createdAt).toBeInstanceOf(Date);
    expect(json).not.toHaveProperty('updatedAt');
    expect(json).toHaveProperty('id', activity.id);
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('__v');
  });

  it('rejects invalid activity actions', async () => {
    await expect(
      new ActivityLogModel({
        actorId: new Types.ObjectId(),
        entityType: 'project',
        entityId: new Types.ObjectId(),
        action: 'invalid.action' as never,
      }).validate(),
    ).rejects.toThrow();
  });
});
