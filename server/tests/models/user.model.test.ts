import { UserModel } from '../../src/modules/users/user.model';
import { useTestDb } from '../setup/mongo-memory';

useTestDb();

beforeAll(async () => {
  await UserModel.init();
});

describe('User model', () => {
  it('creates a valid user and applies defaults', async () => {
    const user = await UserModel.create({
      name: '  Sam Dev  ',
      email: '  SAM@EXAMPLE.COM ',
      password: 'hashed-password',
    });

    expect(user.name).toBe('Sam Dev');
    expect(user.email).toBe('sam@example.com');
    expect(user.role).toBe('developer');
    expect(user.isActive).toBe(true);
  });

  it('rejects duplicate email addresses', async () => {
    await UserModel.create({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'hash',
    });

    await expect(
      UserModel.create({
        name: 'Second User',
        email: 'duplicate@example.com',
        password: 'hash',
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('validates email and omits the password from queries and JSON', async () => {
    await expect(
      UserModel.create({
        name: 'Invalid Email',
        email: 'not-an-email',
        password: 'hashed-password',
      }),
    ).rejects.toThrow();

    const created = await UserModel.create({
      name: 'Query User',
      email: 'query@example.com',
      password: 'hashed-password',
    });
    const queried = await UserModel.findById(created.id);
    const json = created.toJSON();

    expect(queried?.toJSON()).not.toHaveProperty('password');
    expect(json).toHaveProperty('id', created.id);
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('__v');
    expect(json).not.toHaveProperty('password');
  });
});
