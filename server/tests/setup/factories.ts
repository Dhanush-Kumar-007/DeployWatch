import bcrypt from 'bcrypt';
import { env } from '../../src/config/env';
import type { Role } from '../../src/common/constants/enums';
import { UserModel } from '../../src/modules/users/user.model';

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
