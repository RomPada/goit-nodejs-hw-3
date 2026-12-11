import { Router } from 'express';
import * as ads from '../controllers/announcements.controller.ts';
import { authenticate } from '../middleware/authenticate.ts';
import { uploadImage } from '../middleware/upload.ts';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.ts';
import { registry, bearer, json, formData, errorResponse, validationResponse } from '../openapi.ts';
import { createSchema, updateSchema, createFormSchema, updateFormSchema, idSchema, querySchema, announcementSchema, listSchema } from '../validators/announcements.validator.ts';

const router = Router();
router.get('/', validateQuery(querySchema), ads.list);
router.get('/:id', validateParams(idSchema), ads.getOne);
router.post('/', authenticate, uploadImage, validateBody(createSchema), ads.create);
router.patch('/:id', authenticate, validateParams(idSchema), ads.checkOwner, uploadImage, validateBody(updateSchema), ads.update);
router.delete('/:id', authenticate, validateParams(idSchema), ads.remove);

const unauthorized = errorResponse('Unauthorized');
const forbidden = errorResponse('Access denied');
const missing = errorResponse('Announcement not found');
const uploadErrors = { 413: errorResponse('Image must not exceed 5 MB'), 502: errorResponse('Image upload failed'), 503: errorResponse('Cloudinary is not configured') };
registry.registerPath({ method: 'get', path: '/announcements', tags: ['Announcements'], summary: 'List, search and sort announcements',
  request: { query: querySchema }, responses: { 200: { description: 'Paginated list', content: json(listSchema) }, 400: validationResponse },
});
registry.registerPath({ method: 'get', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Get announcement',
  request: { params: idSchema }, responses: { 200: { description: 'Announcement', content: json(announcementSchema) }, 400: validationResponse, 404: missing },
});
registry.registerPath({ method: 'post', path: '/announcements', tags: ['Announcements'], summary: 'Create announcement', security: bearer,
  description: 'Use multipart/form-data to upload an optional image. JSON is also supported without an image.',
  request: { body: { required: true, content: { ...formData(createFormSchema), ...json(createSchema) } } }, responses: { 201: { description: 'Created', content: json(announcementSchema) }, 400: validationResponse, 401: unauthorized, ...uploadErrors },
});
registry.registerPath({ method: 'patch', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Update own announcement', security: bearer,
  description: 'Send at least one field or a new image. Existing image is retained when no file is supplied.',
  request: { params: idSchema, body: { required: true, content: { ...formData(updateFormSchema), ...json(updateSchema) } } }, responses: { 200: { description: 'Updated', content: json(announcementSchema) }, 400: validationResponse, 401: unauthorized, 403: forbidden, 404: missing, ...uploadErrors },
});
registry.registerPath({ method: 'delete', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Delete own announcement', security: bearer,
  request: { params: idSchema }, responses: { 204: { description: 'Deleted' }, 400: validationResponse, 401: unauthorized, 403: forbidden, 404: missing },
});
export default router;
