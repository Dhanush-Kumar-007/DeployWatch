import { Router } from 'express';
import { healthRoutes } from './health.routes';
import { authRoutes } from '../modules/auth/auth.routes';
import { usersRoutes } from '../modules/users/users.routes';
import { projectsRoutes } from '../modules/projects/projects.routes';
import { activityRoutes } from '../modules/activity/activity.routes';
import { deploymentsRoutes } from '../modules/deployments/deployments.routes';
import { incidentsRoutes } from '../modules/incidents/incidents.routes';
import { analyticsRoutes } from '../modules/analytics/analytics.routes';
import { dashboardRoutes } from '../modules/dashboard/dashboard.routes';

export const routes = Router();

routes.use(healthRoutes);
routes.use('/auth', authRoutes);
routes.use('/users', usersRoutes);
routes.use('/projects', projectsRoutes);
routes.use('/activity', activityRoutes);
routes.use('/deployments', deploymentsRoutes);
routes.use('/incidents', incidentsRoutes);
routes.use('/analytics', analyticsRoutes);
routes.use('/dashboard', dashboardRoutes);
