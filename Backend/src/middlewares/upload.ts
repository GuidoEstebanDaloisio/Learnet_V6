import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../utils/AppError';

export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

/** Subida de foto de perfil: solo imágenes, tamaño máximo configurable por .env */
export const avatarUpload = multer({
  storage,
  limits: { fileSize: env.maxAvatarMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)) cb(null, true);
    else cb(badRequest('Solo se permiten imágenes (png, jpg, webp, gif)'));
  },
});
