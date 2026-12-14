import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one digit');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(50),
    email: z.email().trim().toLowerCase(),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.email().trim().toLowerCase(),
    password: z.string().min(1),
  })
  .strict();
