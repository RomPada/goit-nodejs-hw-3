import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import createError from 'http-errors';

declare global {
  namespace Express {
    interface Request { user?: { sub: number; username: string } }
  }
}
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const match = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return next(createError(401, 'Missing or invalid access token'));
  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET!, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || payload.type !== 'access' || typeof payload.sub !== 'number' || typeof payload.username !== 'string') {
      return next(createError(401, 'Invalid or expired access token'));
    }
    req.user = { sub: payload.sub, username: payload.username };
    next();
  } catch {
    next(createError(401, 'Invalid or expired access token'));
  }
}
