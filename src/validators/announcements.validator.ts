import { z } from 'zod';
import { registry } from '../openapi.ts';
import { userSchema } from './auth.validator.ts';

const category = z.enum(['sale', 'service', 'job', 'other']);
const fields = z.object({
  title: z.string().trim().min(5).max(50).openapi({ example: 'Mountain bicycle' }),
  description: z.string().trim().min(10).openapi({ example: 'Mountain bicycle in good condition' }),
  price: z.number().positive().openapi({ example: 8000 }),
  category: category.openapi({ example: 'sale' }),
});
export const createSchema = registry.register('CreateAnnouncement', fields);
export const updateSchema = registry.register('UpdateAnnouncement', fields.partial());
// OpenAPI describes the binary file; actual file parsing is handled by Multer.
const image = z.string().optional().openapi({ type: 'string', format: 'binary', description: 'Optional JPEG, PNG, WEBP or GIF image, up to 5 MB' });
export const createFormSchema = registry.register('CreateAnnouncementForm', z.object({ ...fields.shape, image }));
export const updateFormSchema = registry.register('UpdateAnnouncementForm', z.object({ ...fields.partial().shape, image }).openapi({ minProperties: 1 }));
export const idSchema = z.object({ id: z.coerce.number().int().positive().max(2147483647).openapi({ example: 1 }) });
export const querySchema = z.object({
  search: z.string().trim().optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().positive().max(214748365).default(1),
});
export const announcementSchema = registry.register('Announcement', z.object({ ...fields.shape,
  id: z.number().int(), imageUrl: z.string().url().nullable(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), user: userSchema,
}));
export const listSchema = registry.register('AnnouncementList', z.object({
  data: z.array(announcementSchema),
  pagination: z.object({ total: z.number().int(), page: z.number().int(), totalPages: z.number().int(), perPage: z.literal(10) }),
}));
export type CreateInput = z.infer<typeof createSchema>;
export type UpdateInput = z.infer<typeof updateSchema>;
export type ListQuery = z.infer<typeof querySchema>;
