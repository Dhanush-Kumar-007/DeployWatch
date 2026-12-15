import type { Role } from './user.types';

export type MyAccess = 'admin' | 'owner' | 'member';

export interface ProjectOwner {
  id: string;
  name: string;
  email: string;
}

export interface ProjectMember {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  addedAt: string;
}

export interface ProjectListItem {
  id: string;
  name: string;
  key: string;
  description?: string;
  repositoryUrl?: string;
  ownerId: string;
  isArchived: boolean;
  owner: ProjectOwner;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail extends ProjectListItem {
  members: ProjectMember[];
  myAccess: MyAccess;
}

export interface CreateProjectInput {
  name: string;
  key: string;
  description?: string;
  repositoryUrl?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  repositoryUrl?: string;
}
