import type { Request, Response, NextFunction } from 'express';
import type { ZodType } from 'zod';
import { removeTempFile } from './upload.ts';

type Source = 'body' | 'params' | 'query';
function validate(source: Source, schema: ZodType) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req[source] ?? {});
    if (!parsed.success) {
      if (req.file) await removeTempFile(req.file.path);
      res.status(400).json({ error: 'Validation failed', details: parsed.error.issues.map(issue => ({ path: [source, ...issue.path.map(String)].join('.'), message: issue.message })) });
      return;
    }
    Object.defineProperty(req, source, { value: parsed.data, writable: true, configurable: true });
    next();
  };
}
export const validateBody = (schema: ZodType) => validate('body', schema);
export const validateParams = (schema: ZodType) => validate('params', schema);
export const validateQuery = (schema: ZodType) => validate('query', schema);
