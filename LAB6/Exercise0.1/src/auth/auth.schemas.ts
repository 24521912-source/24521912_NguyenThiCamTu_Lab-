import { z } from 'zod';

import type {
  LoginCredentials,
  RegistrationPayload,
} from './auth.types';

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .pipe(
    z.email({
      error: 'Enter a valid email address.',
    }),
  );

export const loginSchema = z.object({
  email: emailSchema,

  password: z
    .string()
    .min(1, 'Password is required.'),
}) satisfies z.ZodType<LoginCredentials>;

export const registrationSchema = z.object({
  email: emailSchema,

  password: z
    .string()
    .min(
      6,
      'Password must contain at least 6 characters.',
    ),
}) satisfies z.ZodType<RegistrationPayload>;