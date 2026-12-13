import argon2 from 'argon2';

// Section 7.2: Argon2id, Memory 19 MiB (19456 KiB), 2 iterations, unique salt per password
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1
};

export async function hashPassword(plainPassword) {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string');
  }
  return argon2.hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(hash, plainPassword) {
  if (!hash || !plainPassword) {
    return false;
  }
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}
