import mongoose from 'mongoose';
import { env } from './env';

export async function connectDB(uri: string): Promise<void> {
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, { autoIndex: env.NODE_ENV !== 'production' });
    console.log('MongoDB connected successfully.');
  } catch (error) {
    console.error('MongoDB connection failed.');
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
