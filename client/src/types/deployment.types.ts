export type Environment = 'development' | 'staging' | 'production';
export type DeploymentStatus =
  | 'pending'
  | 'in_progress'
  | 'success'
  | 'failed'
  | 'rolled_back';

export interface Deployment {
  id: string;
  projectId: string;
  environment: Environment;
  version: string;
  branch: string;
  commitSha?: string;
  status: DeploymentStatus;
  triggeredById: string;
  triggeredBy: { id: string; name: string; email: string } | null;
  notes?: string;
  startedAt: string;
  finishedAt?: string;
  durationSeconds?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDeploymentInput {
  projectId: string;
  environment: Environment;
  version: string;
  branch?: string;
  commitSha?: string;
  notes?: string;
}

export interface UpdateDeploymentInput {
  version?: string;
  branch?: string;
  commitSha?: string;
  notes?: string;
  status?: DeploymentStatus;
}
