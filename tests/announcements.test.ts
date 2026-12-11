import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import request from 'supertest';

const db = vi.hoisted(() => ({ announcement: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() } }));
const cloud = vi.hoisted(() => ({ config: vi.fn(), uploader: { upload: vi.fn() } }));
vi.mock('../prisma/client.ts', () => ({ default: db }));
vi.mock('cloudinary', () => ({ v2: cloud }));
import app from '../app.ts';
import { issueTokens } from '../src/controllers/auth.controller.ts';
import { uploadDir } from '../src/middleware/upload.ts';

const user = { id: 1, username: 'demo_user', email: 'demo@example.com', name: 'Demo User' };
const fields = { title: 'Mountain bicycle', description: 'Mountain bicycle in good condition', price: 8000, category: 'sale' };
const url = 'https://res.cloudinary.com/demo/image/upload/v1/announcements/sample.png';
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8o0AAAAASUVORK5CYII=', 'base64');
const auth = () => `Bearer ${issueTokens(user).accessToken}`;
const post = () => request(app).post('/announcements').set('Authorization', auth()).field('title', fields.title).field('description', fields.description).field('price', String(fields.price)).field('category', fields.category);
beforeEach(() => {
  vi.resetAllMocks();
  cloud.uploader.upload.mockResolvedValue({ secure_url: url });
  db.announcement.create.mockImplementation(async ({ data }) => ({ id: 1, ...data, user }));
  db.announcement.update.mockImplementation(async ({ data }) => ({ id: 1, ...fields, ...data, user }));
  db.announcement.findUnique.mockResolvedValue({ userId: user.id });
});

describe('Announcement photos (mock database and Cloudinary)', () => {
  it('creates a multipart announcement without an image', async () => {
    const response = await post();
    expect(response.status).toBe(201);
    expect(response.body.imageUrl).toBeNull();
    expect(response.body.price).toBe(8000);
    expect(cloud.uploader.upload).not.toHaveBeenCalled();
  });
  it('uploads a file, saves its URL and removes the local copy', async () => {
    cloud.uploader.upload.mockImplementationOnce(async filePath => {
      expect(existsSync(filePath)).toBe(true);
      return { secure_url: url };
    });
    const response = await post().attach('image', image, 'photo.png');
    expect(response.status).toBe(201);
    expect(response.body.imageUrl).toBe(url);
    expect(db.announcement.create.mock.calls[0][0].data.imageUrl).toBe(url);
    expect(existsSync(cloud.uploader.upload.mock.calls[0][0])).toBe(false);
  });
  it('supports a photo-only PATCH', async () => {
    const response = await request(app).patch('/announcements/1').set('Authorization', auth()).attach('image', image, 'photo.png');
    expect(response.status).toBe(200);
    expect(db.announcement.update.mock.calls[0][0].data).toEqual({ imageUrl: url });
  });
  it('keeps the previous image when only the title changes', async () => {
    const response = await request(app).patch('/announcements/1').set('Authorization', auth()).field('title', 'Updated bicycle');
    expect(response.status).toBe(200);
    expect(db.announcement.update.mock.calls[0][0].data).toEqual({ title: 'Updated bicycle' });
  });
  it('rejects a foreign announcement before uploading', async () => {
    db.announcement.findUnique.mockResolvedValue({ userId: 2 });
    const response = await request(app).patch('/announcements/1').set('Authorization', auth()).attach('image', image, 'photo.png');
    expect(response.status).toBe(403);
    expect(cloud.uploader.upload).not.toHaveBeenCalled();
  });
  it('rejects unsupported files', async () => {
    const response = await post().attach('image', Buffer.from('not an image'), 'notes.txt');
    expect(response.status).toBe(400);
    expect(cloud.uploader.upload).not.toHaveBeenCalled();
  });
  it('removes the temporary image even if Cloudinary fails', async () => {
    cloud.uploader.upload.mockRejectedValueOnce(new Error('provider unavailable'));
    const response = await post().attach('image', image, 'photo.png');
    expect(response.status).toBe(502);
    expect(existsSync(cloud.uploader.upload.mock.calls[0][0])).toBe(false);
    expect(db.announcement.create).not.toHaveBeenCalled();
  });
  it('removes the temporary image when the form is invalid', async () => {
    const response = await request(app).post('/announcements').set('Authorization', auth()).field('title', 'x').attach('image', image, 'photo.png');
    expect(response.status).toBe(400);
    expect(cloud.uploader.upload).not.toHaveBeenCalled();
    expect(readdirSync(uploadDir).filter(file => file !== '.gitkeep')).toEqual([]);
  });
});
