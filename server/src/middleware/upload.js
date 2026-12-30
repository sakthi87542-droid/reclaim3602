import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { isCloudinaryConfigured } from '../config/env.js';
import { uploadImageBuffer } from '../config/cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const storage = multer.memoryStorage();

export const uploadImages = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: 5,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, WEBP, and GIF image files are allowed.'));
    }
    cb(null, true);
  },
});

export async function persistUploadedFiles(files = [], folder = 'reclaim360') {
  const results = [];
  for (const file of files) {
    if (isCloudinaryConfigured()) {
      const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, folder);
      if (uploaded) {
        results.push(uploaded);
        continue;
      }
    }
    const extMap = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const ext = extMap[file.mimetype] || '.jpg';
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const filepath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filepath, file.buffer);
    results.push({
      url: `/uploads/${filename}`,
      publicId: filename,
    });
  }
  return results;
}
