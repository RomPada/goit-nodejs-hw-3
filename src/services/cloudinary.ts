import { v2 as cloudinary } from 'cloudinary';
import createError from 'http-errors';
import { removeTempFile } from '../middleware/upload.ts';

export async function uploadToCloudinary(filePath: string) {
  try {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw createError(503, 'Cloudinary is not configured');
    }
    cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true });
    try {
      const result = await cloudinary.uploader.upload(filePath, { folder: 'announcements', resource_type: 'image' });
      return result.secure_url;
    } catch (error) {
      // Do not include provider credentials or signed request data in logs.
      throw createError(502, 'Image upload failed');
    }
  } finally {
    await removeTempFile(filePath);
  }
}
