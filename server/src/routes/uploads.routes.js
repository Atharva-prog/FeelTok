import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import { LIMITS } from '@feeltok/shared/constants';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadSignSchema } from '../validators/index.js';
import { env } from '../config/env.js';
import { createHttpError } from '../utils/sanitize.js';

const router = Router();
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

function signLocalUploadToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyLocalUploadToken(token) {
  const [data, sig] = String(token || '').split('.');
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

router.post('/sign', requireAuth, validate(uploadSignSchema), async (req, res, next) => {
  try {
    const { contentType, sizeBytes } = req.body;
    const ext = EXT_BY_MIME[contentType];
    if (!ext) {
      return next(createHttpError(400, 'Unsupported image type', 'INVALID_FILE_TYPE'));
    }

    const randomName = `${crypto.randomUUID()}${ext}`;

    // If Cloudinary is configured, return signed Cloudinary upload metadata
    if (env.CLOUDINARY_URL && env.CLOUDINARY_URL.startsWith('cloudinary://')) {
      const parsed = new URL(env.CLOUDINARY_URL);
      const timestamp = Math.floor(Date.now() / 1000);
      const publicId = `feeltok/${randomName.replace(ext, '')}`;
      const toSign = `public_id=${publicId}&timestamp=${timestamp}${parsed.password}`;
      const signature = crypto.createHash('sha1').update(toSign).digest('hex');

      return res.json({
        provider: 'cloudinary',
        uploadUrl: `https://api.cloudinary.com/v1_1/${parsed.hostname}/image/upload`,
        method: 'POST',
        fields: {
          api_key: parsed.username,
          timestamp,
          public_id: publicId,
          signature
        },
        publicUrl: `https://res.cloudinary.com/${parsed.hostname}/image/upload/${publicId}${ext}`
      });
    }

    // Signed local upload URL fallback for development and self-hosted deployments
    const token = signLocalUploadToken({
      fileName: randomName,
      contentType,
      maxBytes: sizeBytes,
      userId: req.user.id,
      exp: Date.now() + 5 * 60 * 1000
    });

    return res.json({
      provider: 'local',
      uploadUrl: `/api/uploads/local/${token}`,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      publicUrl: `/uploads/${randomName}`
    });
  } catch (err) {
    return next(err);
  }
});

router.put(
  '/local/:token',
  express.raw({ type: LIMITS.ALLOWED_IMAGE_TYPES, limit: LIMITS.MAX_UPLOAD_BYTES }),
  async (req, res, next) => {
    try {
      const claims = verifyLocalUploadToken(req.params.token);
      if (!claims) {
        return next(createHttpError(403, 'Invalid or expired upload token', 'INVALID_UPLOAD_TOKEN'));
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return next(createHttpError(400, 'Missing image binary body', 'EMPTY_UPLOAD'));
      }

      if (req.body.length > LIMITS.MAX_UPLOAD_BYTES || req.body.length > claims.maxBytes) {
        return next(createHttpError(413, 'Uploaded file exceeds size limit', 'FILE_TOO_LARGE'));
      }

      const safeFileName = path.basename(claims.fileName);
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOAD_DIR, safeFileName), req.body);

      return res.status(201).json({
        ok: true,
        publicUrl: `/uploads/${safeFileName}`
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
