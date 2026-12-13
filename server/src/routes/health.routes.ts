import { Router } from 'express';
import { sendSuccess } from '../common/utils/apiResponse';

export const healthRoutes = Router();

healthRoutes.get('/health', (_request, response) => {
  sendSuccess(response, {
    status: 'ok',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});
