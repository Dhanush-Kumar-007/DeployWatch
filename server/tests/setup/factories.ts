import bcrypt from 'bcrypt';
import { env } from '../../src/config/env';
import type { Role } from '../../src/common/constants/enums';
import { UserModel } from '../../src/modules/users/user.model';
import { ProjectModel } from '../../src/modules/projects/project.model';
import { DeploymentModel } from '../../src/modules/deployments/deployment.model';
import { IncidentModel } from '../../src/modules/incidents/incident.model';

export async function createUser(input: {
  role?: Role;
  email?: string;
  password?: string;
  name?: string;
} = {}): Promise<InstanceType<typeof UserModel>> {
  const password = await bcrypt.hash(input.password ?? 'Passw0rdOK', env.BCRYPT_SALT_ROUNDS);
  return UserModel.create({
    name: input.name ?? 'Test User',
    email: input.email ?? 'test@example.com',
    password,
    role: input.role ?? 'developer',
  });
}

let projectKeyCounter = 0;

export async function createProject(input: {
  ownerId: string;
  members?: Array<{ userId: string }>;
  isArchived?: boolean;
  key?: string;
  name?: string;
}): Promise<InstanceType<typeof ProjectModel>> {
  projectKeyCounter += 1;
  const key = (input.key ?? `P${projectKeyCounter}`).toUpperCase();
  return ProjectModel.create({
    ownerId: input.ownerId,
    name: input.name ?? `Project ${projectKeyCounter}`,
    key,
    isArchived: input.isArchived ?? false,
    members: (input.members ?? []).map((member) => ({
      userId: member.userId,
      addedAt: new Date(),
    })),
  });
}

export async function createDeployment(input: {
  projectId: string;
  triggeredById: string;
  environment?: 'development' | 'staging' | 'production';
  version?: string;
  status?: 'pending' | 'in_progress' | 'success' | 'failed' | 'rolled_back';
}): Promise<InstanceType<typeof DeploymentModel>> {
  return DeploymentModel.create({
    projectId: input.projectId,
    triggeredById: input.triggeredById,
    environment: input.environment ?? 'staging',
    version: input.version ?? '1.0.0',
    status: input.status ?? 'pending',
  });
}

export async function createIncident(input: {
  projectId: string;
  reportedById: string;
  deploymentId?: string;
  title?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'open' | 'investigating' | 'mitigated' | 'resolved';
}): Promise<InstanceType<typeof IncidentModel>> {
  return IncidentModel.create({
    projectId: input.projectId,
    reportedById: input.reportedById,
    deploymentId: input.deploymentId,
    title: input.title ?? 'Service degradation',
    severity: input.severity ?? 'high',
    status: input.status ?? 'open',
  });
}
