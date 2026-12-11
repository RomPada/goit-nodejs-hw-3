import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import createError from 'http-errors';
import logger from '../logger.ts';

export const uploadDir = path.resolve('uploads');
mkdirSync(uploadDir, { recursive: true });
const extensions: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif',
};
const uploader = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, randomUUID() + extensions[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, parts: 12 },
  fileFilter: (_req, file, cb) => {
    if (!Object.hasOwn(extensions, file.mimetype)) return cb(createError(400, 'Only JPEG, PNG, WEBP and GIF images are allowed'));
    cb(null, true);
  },
}).single('image');

export async function removeTempFile(filePath: string) {
  try { await unlink(filePath); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') logger.error({ err: error }, 'Temporary file cleanup failed');
  }
}
export function uploadImage(req: Request, res: Response, next: NextFunction) {
  uploader(req, res, error => {
    if (req.file) {
      const filePath = req.file.path;
      // Fallback for validation failures and interrupted requests.
      res.once('close', () => { void removeTempFile(filePath); });
    }
    if (error instanceof multer.MulterError) {
      return next(createError(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400, error.code === 'LIMIT_FILE_SIZE' ? 'Image must not exceed 5 MB' : error.message));
    }
    if (error) return next(error);
    // HTML form fields are strings; keep JSON numbers strict as before.
    if (req.is('multipart/form-data') && typeof req.body?.price === 'string' && req.body.price.trim() !== '') {
      req.body.price = Number(req.body.price);
    }
    next();
  });
}
