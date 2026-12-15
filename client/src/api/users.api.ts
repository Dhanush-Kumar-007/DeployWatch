import type { ApiSuccess, PaginationMeta } from '@/types/api.types';
import type { Role, User } from '@/types/user.types';
import { axiosInstance } from './axiosInstance';

export async function listUsers(params: {
  page?: number;
  limit?: number;
  role?: Role;
  search?: string;
}): Promise<{ items: User[]; meta: PaginationMeta }> {
  const res = await axiosInstance.get<ApiSuccess<User[]>>('/users', { params });
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 10, total: res.data.data.length, totalPages: 1 },
  };
}

export async function updateUserRole(id: string, role: Role): Promise<User> {
  const res = await axiosInstance.patch<ApiSuccess<{ user: User }>>(`/users/${id}/role`, {
    role,
  });
  return res.data.data.user;
}
