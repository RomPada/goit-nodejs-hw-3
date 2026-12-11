import { z } from 'zod';
import { registry } from '../openapi.ts';

export const registerSchema = registry.register('RegisterRequest', z.object({
  username: z.string().trim().min(3).max(30).openapi({ example: 'demo_user' }),
  email: z.email().openapi({ example: 'demo@example.com' }),
  password: z.string().min(6).refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Password must not exceed 72 bytes').openapi({ example: 'secret123' }),
  name: z.string().trim().min(2).openapi({ example: 'Roman' }),
}));
export const loginSchema = registry.register('LoginRequest', z.object({
  username: z.string().min(1).openapi({ example: 'demo_user' }),
  password: z.string().min(1).openapi({ example: 'secret123' }),
}));
export const refreshSchema = registry.register('RefreshRequest', z.object({ refreshToken: z.string().min(1) }));
export const userSchema = registry.register('PublicUser', z.object({
  id: z.number().int(), username: z.string(), email: z.email(), name: z.string(),
}));
export const profileSchema = registry.register('Profile', userSchema.extend({ createdAt: z.iso.datetime() }));
export const tokensSchema = registry.register('Tokens', z.object({ accessToken: z.string(), refreshToken: z.string() }));
export const authResponseSchema = registry.register('AuthResponse', tokensSchema.extend({ user: userSchema }));
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
