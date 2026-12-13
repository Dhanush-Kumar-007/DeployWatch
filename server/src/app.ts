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
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
