import { Types } from 'mongoose';
import { ProjectModel } from '../../src/modules/projects/project.model';
import { useTestDb } from '../setup/mongo-memory';

useTestDb();

beforeAll(async () => {
  await ProjectModel.init();
});

describe('Project model', () => {
  it('creates a project with normalized key and defaults', async () => {
    const project = await ProjectModel.create({
      name: 'Deploy Watch',
      key: 'dw1',
      ownerId: new Types.ObjectId(),
    });

    expect(project.key).toBe('DW1');
    expect(project.isArchived).toBe(false);
    expect(project.members).toHaveLength(0);
  });

  it('rejects invalid keys and duplicate keys', async () => {
    await expect(
      ProjectModel.create({
        name: 'Invalid Project',
        key: '1bad',
        ownerId: new Types.ObjectId(),
      }),
    ).rejects.toThrow();

    await ProjectModel.create({
      name: 'First Project',
      key: 'DUP1',
      ownerId: new Types.ObjectId(),
    });

    await expect(
      ProjectModel.create({
        name: 'Second Project',
        key: 'DUP1',
        ownerId: new Types.ObjectId(),
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects duplicate member IDs within one project', async () => {
    const memberId = new Types.ObjectId();
    const project = new ProjectModel({
      name: 'Member Project',
      key: 'MEM1',
      ownerId: new Types.ObjectId(),
      members: [{ userId: memberId }, { userId: memberId }],
    });

    await expect(project.validate()).rejects.toThrow(
      'Project members must have unique user IDs',
    );
  });
});
