import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import createError from 'http-errors';
import prisma from '../../prisma/client.ts';
import logger from '../logger.ts';
import type { RegisterInput, LoginInput, RefreshInput } from '../validators/auth.validator.ts';

export const publicUser = { id: true, username: true, email: true, name: true } as const;

export function issueTokens(user: { id: number; username: string }) {
  const secret = process.env.JWT_SECRET!;
  return {
    accessToken: jwt.sign({ sub: user.id, username: user.username, type: 'access' }, secret, { expiresIn: '15m', algorithm: 'HS256', jwtid: randomUUID() }),
    refreshToken: jwt.sign({ sub: user.id, type: 'refresh' }, secret, { expiresIn: '7d', algorithm: 'HS256', jwtid: randomUUID() }),
  };
}
export async function register(req: Request, res: Response) {
  const input = req.body as RegisterInput;
  const existing = await prisma.user.findFirst({ where: { OR: [{ username: input.username }, { email: input.email }] } });
  if (existing) throw createError(409, 'Username or email already taken');
  const password = await bcrypt.hash(input.password, 12);
  const result = await prisma.$transaction(async tx => {
    const user = await tx.user.create({ data: { ...input, password }, select: publicUser });
    const tokens = issueTokens(user);
    await tx.refreshToken.create({ data: { userId: user.id, token: tokens.refreshToken } });
    return { user, ...tokens };
  });
  logger.info({ userId: result.user.id }, 'User registered');
  res.status(201).json(result);
}
export async function login(req: Request, res: Response) {
  const { username, password } = req.body as LoginInput;
  const record = await prisma.user.findUnique({ where: { username } });
  if (!record || !(await bcrypt.compare(password, record.password))) {
    logger.warn('Login rejected');
    throw createError(401, 'Invalid credentials');
  }
  const user = { id: record.id, username: record.username, email: record.email, name: record.name };
  const tokens = issueTokens(user);
  await prisma.refreshToken.upsert({ where: { userId: user.id }, update: { token: tokens.refreshToken }, create: { userId: user.id, token: tokens.refreshToken } });
  logger.info({ userId: user.id }, 'User logged in');
  res.json({ user, ...tokens });
}
export async function refresh(req: Request, res: Response) {
  const { refreshToken } = req.body as RefreshInput;
  const invalid = () => createError(401, 'Invalid refresh token');
  let payload: string | jwt.JwtPayload;
  try { payload = jwt.verify(refreshToken, process.env.JWT_SECRET!, { algorithms: ['HS256'] }); }
  catch { throw invalid(); }
  if (typeof payload === 'string' || payload.type !== 'refresh' || typeof payload.sub !== 'number') throw invalid();
  const userId = payload.sub;
  const tokens = await prisma.$transaction(async tx => {
    const stored = await tx.refreshToken.findUnique({ where: { token: refreshToken }, include: { user: { select: publicUser } } });
    if (!stored || stored.userId !== userId) throw invalid();
    const removed = await tx.refreshToken.deleteMany({ where: { token: refreshToken, userId } });
    if (removed.count !== 1) throw invalid();
    const nextTokens = issueTokens(stored.user);
    await tx.refreshToken.create({ data: { userId, token: nextTokens.refreshToken } });
    return nextTokens;
  });
  res.json(tokens);
}
export async function logout(req: Request, res: Response) {
  await prisma.refreshToken.deleteMany({ where: { userId: req.user!.sub } });
  res.status(204).end();
}
export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.user!.sub }, select: { ...publicUser, createdAt: true } });
  if (!user) throw createError(404, 'User not found');
  res.json(user);
}
