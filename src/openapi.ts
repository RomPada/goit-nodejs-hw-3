import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

extendZodWithOpenApi(z);
export const registry = new OpenAPIRegistry();
registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http', scheme: 'bearer', bearerFormat: 'JWT',
});
export const bearer = [{ bearerAuth: [] }];
export const json = (schema: z.ZodType) => ({ 'application/json': { schema } });
export const formData = (schema: z.ZodType) => ({ 'multipart/form-data': { schema } });
export const errorResponse = (description: string) => ({ description, content: json(z.object({ error: z.string() })) });
export const validationResponse = {
  description: 'Validation failed',
  content: json(z.object({ error: z.string(), details: z.array(z.object({ path: z.string(), message: z.string() })) })),
};
export function generateOpenApiDocument() {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.0',
    info: { title: 'Announcements API', version: '1.1.0', description: 'REST API with JWT authentication and image uploads' },
    servers: [{ url: '/' }],
  });
}
