import { Types } from 'mongoose';
import type { Role } from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { ProjectModel, type ProjectDocument } from './project.model';
import { UserModel } from '../users/user.model';
// Documented cross-module exception: projects.service cascades hard deletes to Deployment and Incident models.
import { DeploymentModel } from '../deployments/deployment.model';
import { IncidentModel } from '../incidents/incident.model';
import { logActivity } from '../activity/activity.service';
import { requireActiveUser } from '../users/users.service';

export type AccessLevel = 'read' | 'write' | 'owner';
export interface AccessUser { id: string; role: Role }
export type MyAccess = 'admin' | 'owner' | 'member';

export interface ProjectListItem {
  id: string;
  name: string;
  key: string;
  description?: string;
  repositoryUrl?: string;
  ownerId: string;
  isArchived: boolean;
  owner: { id: string; name: string; email: string };
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail extends ProjectListItem {
  members: Array<{ user: { id: string; name: string; email: string; role: Role }; addedAt: string }>;
  myAccess: MyAccess;
}

function sameId(a: Types.ObjectId | string, b: Types.ObjectId | string): boolean {
  return a.toString() === b.toString();
}

function publicOwner(user: InstanceType<typeof UserModel> | null): { id: string; name: string; email: string } {
  return user ? { id: user.id, name: user.name, email: user.email } : { id: '', name: '', email: '' };
}

export async function assertProjectAccess(
  user: AccessUser,
  projectId: string,
  level: AccessLevel,
  options: { allowArchived?: boolean } = {},
): Promise<{ project: ProjectDocument; access: MyAccess }> {
  const project = await ProjectModel.findById(projectId);
  if (!project) throw AppError.notFound('Project not found');

  if (user.role === 'admin') {
    if ((level === 'write' || level === 'owner') && project.isArchived && !options.allowArchived) {
      throw AppError.conflict('Project is archived');
    }
    return { project, access: 'admin' };
  }

  const owner = sameId(project.ownerId, user.id);
  const member = project.members.some((item) => sameId(item.userId, user.id));
  if (!owner && !member) throw AppError.notFound('Project not found');

  if (level === 'read') return { project, access: owner ? 'owner' : 'member' };
  if (level === 'write') {
    if (user.role !== 'developer') throw AppError.forbidden();
    if (project.isArchived && !options.allowArchived) throw AppError.conflict('Project is archived');
    return { project, access: owner ? 'owner' : 'member' };
  }
  if (!owner) throw AppError.forbidden();
  if (project.isArchived && !options.allowArchived) throw AppError.conflict('Project is archived');
  return { project, access: 'owner' };
}

export async function getAccessibleProjectIds(
  user: AccessUser,
): Promise<{ all: true } | { all: false; ids: Types.ObjectId[] }> {
  if (user.role === 'admin') return { all: true };
  const projects = await ProjectModel.find({
    $or: [{ ownerId: new Types.ObjectId(user.id) }, { 'members.userId': new Types.ObjectId(user.id) }],
  }).select('_id');
  return { all: false, ids: projects.map((project) => project._id) };
}

async function presentListItem(project: ProjectDocument): Promise<ProjectListItem> {
  const owner = await UserModel.findById(project.ownerId);
  return {
    id: project.id,
    name: project.name,
    key: project.key,
    description: project.description,
    repositoryUrl: project.repositoryUrl,
    ownerId: project.ownerId.toString(),
    isArchived: project.isArchived,
    owner: publicOwner(owner),
    memberCount: project.members.length,
    createdAt: project.createdAt?.toISOString() ?? '',
    updatedAt: project.updatedAt?.toISOString() ?? '',
  };
}

async function presentDetail(project: ProjectDocument, access: MyAccess): Promise<ProjectDetail> {
  const base = await presentListItem(project);
  const memberIds = project.members.map((member) => member.userId);
  const users = await UserModel.find({ _id: { $in: memberIds } });
  const userById = new Map(users.map((user) => [user.id, user]));
  const members = project.members.map((member) => {
    const memberUser = userById.get(member.userId.toString());
    return {
      user: memberUser
        ? { id: memberUser.id, name: memberUser.name, email: memberUser.email, role: memberUser.role }
        : { id: member.userId.toString(), name: '', email: '', role: 'viewer' as Role },
      addedAt: member.addedAt.toISOString(),
    };
  });
  return { ...base, members, myAccess: access };
}

export async function createProject(
  user: AccessUser,
  input: { name: string; key: string; description?: string; repositoryUrl?: string },
): Promise<ProjectDetail> {
  const existing = await ProjectModel.findOne({ key: input.key.toUpperCase() });
  if (existing) throw AppError.conflict('Project key already in use');
  let project: ProjectDocument;
  try {
    project = await ProjectModel.create({
      ...input,
      key: input.key.toUpperCase(),
      ownerId: new Types.ObjectId(user.id),
      members: [],
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw AppError.conflict('Project key already in use');
    }
    throw error;
  }
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.created', metadata: { key: project.key } });
  return presentDetail(project, 'owner');
}

export async function listProjects(
  user: AccessUser,
  query: { page: number; limit: number; search?: string; archived: 'true' | 'false' | 'all' },
): Promise<{ items: ProjectListItem[]; total: number }> {
  const scope = await getAccessibleProjectIds(user);
  const filter: Record<string, unknown> = {};
  if (!scope.all) filter._id = { $in: scope.ids };
  if (query.archived === 'false') filter.isArchived = false;
  if (query.archived === 'true') filter.isArchived = true;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    filter.$and = [{ $or: [{ name: pattern }, { key: pattern }] }];
  }
  const [projects, total] = await Promise.all([
    ProjectModel.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    ProjectModel.countDocuments(filter),
  ]);
  return { items: await Promise.all(projects.map(presentListItem)), total };
}

export async function getProject(user: AccessUser, id: string): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'read');
  return presentDetail(project, access);
}

export async function updateProject(
  user: AccessUser,
  id: string,
  input: { name?: string; description?: string; repositoryUrl?: string },
): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'owner');
  const fields: string[] = [];
  for (const field of ['name', 'description', 'repositoryUrl'] as const) {
    if (input[field] !== undefined && input[field] !== project[field]) {
      fields.push(field);
    }
  }
  if (input.name !== undefined) project.name = input.name;
  if (input.description !== undefined) project.description = input.description;
  if (input.repositoryUrl !== undefined) project.repositoryUrl = input.repositoryUrl;
  await project.save();
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.updated', metadata: { fields } });
  return presentDetail(project, access);
}

export async function archiveProject(user: AccessUser, id: string): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'owner', { allowArchived: true });
  if (project.isArchived) throw AppError.conflict('Project is already archived');
  project.isArchived = true;
  await project.save();
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.archived', metadata: {} });
  return presentDetail(project, access);
}

export async function unarchiveProject(user: AccessUser, id: string): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'owner', { allowArchived: true });
  if (!project.isArchived) throw AppError.conflict('Project is not archived');
  project.isArchived = false;
  await project.save();
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.updated', metadata: { isArchived: false } });
  return presentDetail(project, access);
}

export async function deleteProject(user: AccessUser, id: string): Promise<void> {
  if (user.role !== 'admin') throw AppError.forbidden();
  const project = await ProjectModel.findById(id);
  if (!project) throw AppError.notFound('Project not found');
  await Promise.all([
    DeploymentModel.deleteMany({ projectId: project._id }),
    IncidentModel.deleteMany({ projectId: project._id }),
  ]);
  await ProjectModel.deleteOne({ _id: project._id });
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.deleted', metadata: { key: project.key, name: project.name } });
}

export async function addMember(
  user: AccessUser,
  id: string,
  userId: string,
): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'owner');
  await requireActiveUser(userId);
  if (sameId(project.ownerId, userId)) throw AppError.conflict('User is the project owner');
  if (project.members.some((member) => sameId(member.userId, userId))) throw AppError.conflict('User is already a member');
  project.members.push({ userId: new Types.ObjectId(userId), addedAt: new Date() });
  await project.save();
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.member_added', metadata: { userId } });
  return presentDetail(project, access);
}

export async function removeMember(
  user: AccessUser,
  id: string,
  userId: string,
): Promise<ProjectDetail> {
  const { project, access } = await assertProjectAccess(user, id, 'owner');
  if (!project.members.some((member) => sameId(member.userId, userId))) throw AppError.notFound('Member not found');
  project.members = project.members.filter((member) => !sameId(member.userId, userId));
  await project.save();
  await logActivity({ actorId: user.id, projectId: project.id, entityType: 'project', entityId: project.id, action: 'project.member_removed', metadata: { userId } });
  return presentDetail(project, access);
}
