import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/services/password.service.js';
import { decrypt, encrypt } from '../src/services/crypto.service.js';
import { stripHtml } from '../src/utils/sanitize.js';

describe('Security Unit Tests', () => {
  it('hashes passwords with Argon2id and verifies correctly', async () => {
    const hash = await hashPassword('MySecretVibePass123!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'MySecretVibePass123!')).toBe(true);
    expect(await verifyPassword(hash, 'wrong-password')).toBe(false);
  });

  it('encrypts and decrypts message bodies with AES-256-GCM', () => {
    const plain = 'Meet at the purple lounge at 7pm 💜';
    const encrypted = encrypt(plain);

    expect(encrypted.ct).not.toBe(plain);
    expect(Buffer.from(encrypted.iv, 'base64')).toHaveLength(12);
    expect(Buffer.from(encrypted.tag, 'base64')).toHaveLength(16);

    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(plain);
  });

  it('fails to decrypt tampered ciphertext or tampered auth tag', () => {
    const encrypted = encrypt('Confidential message');
    const ctBytes = Buffer.from(encrypted.ct, 'base64');
    ctBytes[0] = ctBytes[0] ^ 0xff;

    expect(() =>
      decrypt({
        ct: ctBytes.toString('base64'),
        iv: encrypted.iv,
        tag: encrypted.tag
      })
    ).toThrow();

    const tagBytes = Buffer.from(encrypted.tag, 'base64');
    tagBytes[0] = tagBytes[0] ^ 0xff;
    expect(() =>
      decrypt({
        ct: encrypted.ct,
        iv: encrypted.iv,
        tag: tagBytes.toString('base64')
      })
    ).toThrow();
  });

  it('strips HTML tags and javascript: URIs to prevent XSS', () => {
    expect(stripHtml('<script>alert(1)</script>Hello world!')).toBe('alert(1)Hello world!');
    expect(stripHtml('<img src=x onerror=alert(1)>Safe')).toBe('Safe');
    expect(stripHtml('javascript:alert(1)')).toBe('alert(1)');
  });
});
