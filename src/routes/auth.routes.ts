import { Router } from 'express';
import * as auth from '../controllers/auth.controller.ts';
import { authenticate } from '../middleware/authenticate.ts';
import { authRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validate.ts';
import { registry, bearer, json, errorResponse, validationResponse } from '../openapi.ts';
import { registerSchema, loginSchema, refreshSchema, authResponseSchema, profileSchema, tokensSchema } from '../validators/auth.validator.ts';

const router = Router();
router.use(authRateLimiter);
router.post('/register', validateBody(registerSchema), auth.register);
router.post('/login', validateBody(loginSchema), auth.login);
router.post('/refresh', validateBody(refreshSchema), auth.refresh);
router.post('/logout', authenticate, auth.logout);
router.get('/me', authenticate, auth.me);

const limited = errorResponse('Too many requests, please try again later');
registry.registerPath({ method: 'post', path: '/auth/register', tags: ['Auth'], summary: 'Register',
  request: { body: { required: true, content: json(registerSchema) } },
  responses: { 201: { description: 'Registered', content: json(authResponseSchema) }, 400: validationResponse, 409: errorResponse('Username or email already taken'), 429: limited },
});
registry.registerPath({ method: 'post', path: '/auth/login', tags: ['Auth'], summary: 'Log in',
  request: { body: { required: true, content: json(loginSchema) } },
  responses: { 200: { description: 'Logged in', content: json(authResponseSchema) }, 400: validationResponse, 401: errorResponse('Invalid credentials'), 429: limited },
});
registry.registerPath({ method: 'post', path: '/auth/refresh', tags: ['Auth'], summary: 'Rotate refresh token',
  request: { body: { required: true, content: json(refreshSchema) } },
  responses: { 200: { description: 'New token pair', content: json(tokensSchema) }, 400: validationResponse, 401: errorResponse('Invalid refresh token'), 429: limited },
});
registry.registerPath({ method: 'post', path: '/auth/logout', tags: ['Auth'], summary: 'Log out', security: bearer,
  responses: { 204: { description: 'Logged out' }, 401: errorResponse('Unauthorized'), 429: limited },
});
registry.registerPath({ method: 'get', path: '/auth/me', tags: ['Auth'], summary: 'Current user', security: bearer,
  responses: { 200: { description: 'Profile', content: json(profileSchema) }, 401: errorResponse('Unauthorized'), 404: errorResponse('User not found'), 429: limited },
});
export default router;
