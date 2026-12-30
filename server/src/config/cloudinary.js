import { v2 as cloudinary } from 'cloudinary';
import { env, isCloudinaryConfigured } from './env.js';

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

export async function uploadImageBuffer(buffer, mimetype, folder = 'reclaim360') {
  if (!isCloudinaryConfigured()) {
    return null;
  }
  const base64 = `data:${mimetype};base64,${buffer.toString('base64')}`;
  const result = await cloudinary.uploader.upload(base64, {
    folder,
    resource_type: 'image',
    transformation: [{ width: 1200, crop: 'limit', quality: 'auto' }],
  });
  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

export { cloudinary };
