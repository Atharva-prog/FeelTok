import crypto from 'node:crypto';
import { env } from '../config/env.js';

const CURRENT_KEY_ID = 'v1';

function getKeyBuffer(keyBase64 = env.MESSAGE_ENC_KEY) {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error('Encryption key must be exactly 32 bytes');
  }
  return key;
}

export function encrypt(plainText, keyBase64) {
  const key = getKeyBuffer(keyBase64);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    ct: ct.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    keyId: CURRENT_KEY_ID
  };
}

export function decrypt({ ct, iv, tag }, keyBase64) {
  const key = getKeyBuffer(keyBase64);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(ct, 'base64')),
    decipher.final()
  ]);
  return plain.toString('utf8');
}
