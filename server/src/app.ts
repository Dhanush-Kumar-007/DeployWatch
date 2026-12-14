import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './common/middleware/errorHandler';
import { notFound } from './common/middleware/notFound';
import { requestId } from './common/middleware/requestId';
import { sanitize } from './common/middleware/sanitize';
import { routes } from './routes';

export function createApp(): express.Express {
  const app = express();

  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(requestId);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  }
  app.use(sanitize);
  app.use('/api/v1', routes);

  if (env.NODE_ENV === 'production') {
    const clientDistPath = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDistPath)) {
      app.use(express.static(clientDistPath));
      app.use((request, response, next) => {
        if (request.method === 'GET' && !request.path.startsWith('/api')) {
          response.sendFile(path.join(clientDistPath, 'index.html'));
          return;
        }
        next();
      });
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
