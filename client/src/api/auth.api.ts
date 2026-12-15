import type { ApiSuccess } from '@/types/api.types';
import type { AuthResponse, User } from '@/types/user.types';
import { axiosInstance, setAccessToken } from './axiosInstance';

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await axiosInstance.post<ApiSuccess<AuthResponse>>('/auth/login', input);
  setAccessToken(res.data.data.accessToken);
  return res.data.data;
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await axiosInstance.post<ApiSuccess<AuthResponse>>('/auth/register', input);
  setAccessToken(res.data.data.accessToken);
  return res.data.data;
}

export async function refresh(): Promise<{ accessToken: string }> {
  const res = await axiosInstance.post<ApiSuccess<{ accessToken: string }>>('/auth/refresh');
  setAccessToken(res.data.data.accessToken);
  return res.data.data;
}

export async function logout(): Promise<void> {
  try {
    await axiosInstance.post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
}

export async function getMe(): Promise<User> {
  const res = await axiosInstance.get<ApiSuccess<{ user: User }>>('/auth/me');
  return res.data.data.user;
}
