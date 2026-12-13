import 'dotenv/config';
import { createApp } from './app';

const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const server = createApp().listen(port, () => {
  console.log(`DeployWatch API listening on http://localhost:${port}`);
});

function closeServer() {
  server.close((error) => {
    if (error) {
      console.error('Failed to close the HTTP server cleanly:', error);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', closeServer);
process.on('SIGTERM', closeServer);
