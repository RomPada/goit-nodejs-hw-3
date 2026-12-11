import type { Request, Response, NextFunction } from 'express';
import createError from 'http-errors';
import prisma from '../../prisma/client.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { CreateInput, UpdateInput, ListQuery } from '../validators/announcements.validator.ts';
import { publicUser } from './auth.controller.ts';
import logger from '../logger.ts';
import { uploadToCloudinary } from '../services/cloudinary.ts';

const selectAnnouncement = {
  id: true, title: true, description: true, price: true, category: true, imageUrl: true,
  createdAt: true, updatedAt: true, user: { select: publicUser },
} as const;
const perPage = 10;
async function requireOwner(id: number, userId: number) {
  const item = await prisma.announcement.findUnique({ where: { id }, select: { userId: true } });
  if (!item) throw createError(404, 'Announcement not found');
  if (item.userId !== userId) throw createError(403, 'Access denied');
}
export async function checkOwner(req: Request, _res: Response, next: NextFunction) {
  await requireOwner(Number(req.params.id), req.user!.sub);
  next();
}
async function saveImage(file: Express.Multer.File, userId: number) {
  const url = await uploadToCloudinary(file.path);
  logger.info({ userId, imageUrl: url }, 'Announcement image uploaded');
  return url;
}
export async function list(req: Request, res: Response) {
  const { search, sort, page } = req.query as unknown as ListQuery;
  const direction = sort === 'oldest' ? 'asc' : 'desc';
  const where: Prisma.AnnouncementWhereInput = search ? { title: { contains: search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } } : {};
  const [data, total] = await prisma.$transaction([
    prisma.announcement.findMany({ where, select: selectAnnouncement, orderBy: [{ createdAt: direction }, { id: direction }], skip: (page - 1) * perPage, take: perPage }),
    prisma.announcement.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  res.json({ data, pagination: { total, page, totalPages: Math.ceil(total / perPage), perPage } });
}
export async function getOne(req: Request, res: Response) {
  const item = await prisma.announcement.findUnique({ where: { id: Number(req.params.id) }, select: selectAnnouncement });
  if (!item) throw createError(404, 'Announcement not found');
  res.json(item);
}
export async function create(req: Request, res: Response) {
  const input = req.body as CreateInput;
  const userId = req.user!.sub;
  const imageUrl = req.file ? await saveImage(req.file, userId) : null;
  const item = await prisma.announcement.create({ data: { ...input, userId, imageUrl }, select: selectAnnouncement });
  logger.info({ announcementId: item.id, userId }, 'Announcement created');
  res.status(201).json(item);
}
export async function update(req: Request, res: Response) {
  const id = Number(req.params.id);
  const userId = req.user!.sub;
  const input = req.body as UpdateInput;
  if (!Object.keys(input).length && !req.file) throw createError(400, 'At least one field or image is required');
  const data = { ...input, ...(req.file ? { imageUrl: await saveImage(req.file, userId) } : {}) };
  const item = await prisma.announcement.update({ where: { id, userId }, data, select: selectAnnouncement });
  logger.info({ announcementId: id, userId }, 'Announcement updated');
  res.json(item);
}
export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  const userId = req.user!.sub;
  await requireOwner(id, userId);
  await prisma.announcement.delete({ where: { id, userId } });
  res.status(204).end();
}
