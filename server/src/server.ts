import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import type { Server } from 'node:http';

let isShuttingDown = false;
let server: Server | undefined;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`${signal} received; shutting down.`);

  const forceExit = setTimeout(() => {
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await disconnectDB();
    clearTimeout(forceExit);
    process.exit(0);
  } catch (error) {
    clearTimeout(forceExit);
    console.error('Server shutdown failed.', error);
    process.exit(1);
  }
}

async function startServer(): Promise<void> {
  try {
    await connectDB(env.MONGODB_URI);
    server = createApp().listen(env.PORT, () => {
      console.log(`DeployWatch API listening on http://localhost:${env.PORT}`);
    });
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    console.error('Server startup failed.', error);
    process.exit(1);
  }
}

void startServer();
