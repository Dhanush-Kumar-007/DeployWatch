import bcrypt from 'bcrypt';
import { env } from '../../config/env';
import { AppError } from '../../common/errors/AppError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../common/utils/token';
import { UserModel } from '../users/user.model';

const DUMMY_PASSWORD_HASH =
  '$2b$04$Xn0qS3Q1nXrJ9jR2tVhF0eH7aG7zWmQmX6G9vM7s2nK8n0sY7g6x6';

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: ReturnType<InstanceType<typeof UserModel>['toJSON']>; accessToken: string; refreshToken: string }> {
  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing) {
    throw AppError.conflict('Email already registered');
  }

  const count = await UserModel.countDocuments();
  const password = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    password,
    role: count === 0 ? 'admin' : 'developer',
  });

  const publicUser = user.toJSON();
  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id });
  return { user: publicUser, accessToken, refreshToken };
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<{ user: ReturnType<InstanceType<typeof UserModel>['toJSON']>; accessToken: string; refreshToken: string }> {
  const user = await UserModel.findOne({ email: input.email }).select('+password');
  if (!user) {
    await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
    throw AppError.unauthenticated('Invalid email or password');
  }

  const passwordMatches = user.isActive
    ? await bcrypt.compare(input.password, user.password)
    : false;
  if (!passwordMatches) {
    throw AppError.unauthenticated('Invalid email or password');
  }

  const publicUser = user.toJSON();
  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id });
  return { user: publicUser, accessToken, refreshToken };
}

export async function refresh(
  refreshToken: string,
): Promise<{ accessToken: string }> {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw AppError.unauthenticated('Invalid or expired refresh token');
  }

  const user = await UserModel.findById(payload.sub);
  if (!user || !user.isActive) {
    throw AppError.unauthenticated('Invalid or expired refresh token');
  }

  return {
    accessToken: signAccessToken({ userId: user.id, role: user.role }),
  };
}

export async function getMe(
  userId: string,
): Promise<ReturnType<InstanceType<typeof UserModel>['toJSON']>> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw AppError.notFound('User not found');
  }
  return user.toJSON();
}
