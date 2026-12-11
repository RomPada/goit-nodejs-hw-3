import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';

const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  refreshToken: { create: vi.fn(), upsert: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('../prisma/client.ts', () => ({ default: db }));
import app from '../app.ts';
import { issueTokens } from '../src/controllers/auth.controller.ts';

const user = { id: 1, username: 'demo_user', email: 'demo@example.com', name: 'Demo User' };
beforeEach(() => { vi.resetAllMocks(); });

describe('JWT and password hashing', () => {
  it('issues a 15-minute access token with the user identity', () => {
    const { accessToken } = issueTokens(user);
    const payload = jwt.verify(accessToken, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    expect(payload).toMatchObject({ sub: user.id, username: user.username, type: 'access' });
    expect(payload.exp! - payload.iat!).toBe(900);
  });
  it('issues distinct refresh tokens valid for seven days', () => {
    const first = issueTokens(user).refreshToken;
    const second = issueTokens(user).refreshToken;
    const payload = jwt.verify(first, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(payload.type).toBe('refresh');
    expect(payload.exp! - payload.iat!).toBe(7 * 86400);
    expect(first).not.toBe(second);
  });
  it('hashes a password and rejects a wrong password', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    expect(hash).not.toBe('secret123');
    expect(await bcrypt.compare('secret123', hash)).toBe(true);
    expect(await bcrypt.compare('wrong', hash)).toBe(false);
  });
});

describe('Auth HTTP routes (mock database)', () => {
  it('registers a user, returning 201 without the password', async () => {
    db.user.findFirst.mockResolvedValue(null);
    db.user.create.mockResolvedValue(user);
    db.refreshToken.create.mockResolvedValue({});
    db.$transaction.mockImplementation(async callback => callback(db));
    const result = await request(app).post('/auth/register').send({ username: user.username, email: user.email, name: user.name, password: 'secret123' });
    expect(result.status).toBe(201);
    expect(result.body.user).toEqual(user);
    expect(result.body.user).not.toHaveProperty('password');
    expect(result.body.accessToken).toEqual(expect.any(String));
    expect(db.user.create.mock.calls[0][0].data.password).not.toBe('secret123');
    expect(db.refreshToken.create).toHaveBeenCalledOnce();
  });
  it('returns 401 when the password is wrong', async () => {
    db.user.findUnique.mockResolvedValue({ ...user, password: await bcrypt.hash('secret123', 4) });
    const result = await request(app).post('/auth/login').send({ username: user.username, password: 'wrong' });
    expect(result.status).toBe(401);
    expect(result.body.error).toBe('Invalid credentials');
    expect(db.refreshToken.upsert).not.toHaveBeenCalled();
  });
});
