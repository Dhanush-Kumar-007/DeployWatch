import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { RoleRoute } from '@/components/routing/RoleRoute';
import ActivityPage from '@/pages/activity/ActivityPage';
import UsersAdminPage from '@/pages/admin/UsersAdminPage';
import AnalyticsPage from '@/pages/analytics/AnalyticsPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import DeploymentsPage from '@/pages/deployments/DeploymentsPage';
import IncidentsPage from '@/pages/incidents/IncidentsPage';
import NotFoundPage from '@/pages/NotFoundPage';
import ProjectDetailPage from '@/pages/projects/ProjectDetailPage';
import ProjectsPage from '@/pages/projects/ProjectsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
          <Route path="/deployments" element={<DeploymentsPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route element={<RoleRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<UsersAdminPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
