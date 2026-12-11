import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
vi.mock('../prisma/client.ts', () => ({ default: {} }));
import app from '../app.ts';

describe('Security and documentation', () => {
  it('sets Helmet headers', async () => {
    const response = await request(app).get('/');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
  it('allows an origin from ALLOWED_ORIGINS', async () => {
    const response = await request(app).get('/').set('Origin', 'http://localhost:5173');
    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
  it('rejects a disallowed origin', async () => {
    const response = await request(app).get('/').set('Origin', 'https://untrusted.example');
    expect(response.status).toBe(403);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('documents multipart POST and PATCH and serves Swagger UI', async () => {
    const result = await request(app).get('/openapi.json');
    expect(result.status).toBe(200);
    const document = result.body;
    for (const [path, method] of [['/announcements', 'post'], ['/announcements/{id}', 'patch']]) {
      const schema = document.paths[path][method].requestBody.content['multipart/form-data'].schema;
      const resolved = schema.$ref ? document.components.schemas[schema.$ref.split('/').pop()] : schema;
      expect(resolved.properties.image).toMatchObject({ type: 'string', format: 'binary' });
      expect(resolved.required ?? []).not.toContain('image');
    }
    expect((await request(app).get('/api-docs/')).status).toBe(200);
  });
  it('limits only auth requests: the eleventh is rejected', async () => {
    for (let i = 0; i < 10; i++) {
      const response = await request(app).post('/auth/login').send({});
      expect(response.status).toBe(400);
    }
    const response = await request(app).post('/auth/login').send({});
    expect(response.status).toBe(429);
    expect(response.body.error).toBe('Too many requests, please try again later');
    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).post('/announcements').send({})).status).toBe(401);
  });
});
