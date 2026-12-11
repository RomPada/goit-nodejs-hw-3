import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    env: {
      JWT_SECRET: 'only-for-automated-tests-not-for-production',
      ALLOWED_ORIGINS: 'http://localhost:5173,http://localhost:3000',
      CLOUDINARY_CLOUD_NAME: 'test-cloud', CLOUDINARY_API_KEY: 'test-key', CLOUDINARY_API_SECRET: 'test-secret',
    },
  },
});
