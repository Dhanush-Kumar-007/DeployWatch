import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

jest.setTimeout(120_000);

export function useTestDb(): void {
  let mongoServer: MongoMemoryServer | undefined;
  let isConnected = false;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    isConnected = true;
  });

  afterEach(async () => {
    if (!isConnected) {
      return;
    }

    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) =>
        collection.deleteMany({}),
      ),
    );
  });

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    await mongoServer?.stop();
  });
}
