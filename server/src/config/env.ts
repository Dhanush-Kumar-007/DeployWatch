import 'dotenv/config';
import { z } from 'zod';

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(5000),
    MONGODB_URI: z.string().trim().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    CLIENT_ORIGIN: z.string().url(),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  })
  .superRefine((value, context) => {
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT refresh secret must differ from the access secret',
      });
    }
    if (value.NODE_ENV === 'production') {
      if (value.JWT_ACCESS_SECRET.startsWith('replace-with')) {
        context.addIssue({
          code: 'custom',
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT access secret must not use placeholder value in production',
        });
      }
      if (value.JWT_REFRESH_SECRET.startsWith('replace-with')) {
        context.addIssue({
          code: 'custom',
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT refresh secret must not use placeholder value in production',
        });
      }
    }
  });

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const message = result.error.issues
    .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n');
  const readableMessage = `Invalid environment configuration:\n${message}`;

  if (process.env.NODE_ENV === 'test') {
    throw new Error(readableMessage);
  }

  console.error(readableMessage);
  process.exit(1);
}

export const env = Object.freeze(result.data);
