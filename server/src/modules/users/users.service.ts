import type { Role } from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { buildMeta, parsePagination } from '../../common/utils/pagination';
import { UserModel } from './user.model';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function toPublicUser(user: InstanceType<typeof UserModel>): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt?.toISOString() ?? '',
    updatedAt: user.updatedAt?.toISOString() ?? '',
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers(input: {
  page: number;
  limit: number;
  role?: Role;
  search?: string;
}): Promise<{ users: PublicUser[]; meta: ReturnType<typeof buildMeta> }> {
  const pagination = parsePagination(input);
  const filter: {
    role?: Role;
    $or?: Array<{ name: RegExp } | { email: RegExp }>;
  } = {};
  if (input.role) {
    filter.role = input.role;
  }
  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit),
    UserModel.countDocuments(filter),
  ]);

  return {
    users: users.map(toPublicUser),
    meta: buildMeta(total, pagination.page, pagination.limit),
  };
}

export async function updateUserRole(input: {
  id: string;
  role: Role;
  requesterId: string;
}): Promise<PublicUser> {
  if (input.id === input.requesterId) {
    throw AppError.forbidden('Admins cannot change their own role');
  }

  const user = await UserModel.findById(input.id);
  if (!user) {
    throw AppError.notFound('User not found');
  }

  user.role = input.role;
  await user.save();
  return toPublicUser(user);
}
