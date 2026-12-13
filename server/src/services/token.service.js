import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function signAccessToken({ userId, role }) {
  return jwt.sign({ sub: userId, role }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TTL_SECONDS
  });
}

export function verifyAccessToken(token) {
  if (!token) {
    throw new Error('Missing access token');
  }
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
}

export function generateRawRefreshToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function issueTokenPair(user, existingFamilyId = null) {
  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const rawRefreshToken = generateRawRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const familyId = existingFamilyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const record = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      familyId,
      expiresAt
    }
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    refreshTokenRecord: record,
    expiresIn: ACCESS_TTL_SECONDS
  };
}

export async function rotateRefreshToken(rawToken) {
  if (!rawToken) {
    const err = new Error('Refresh token is required');
    err.status = 401;
    err.code = 'INVALID_REFRESH_TOKEN';
    throw err;
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, email: true, role: true }
      }
    }
  });

  if (!existing) {
    const err = new Error('Invalid refresh token');
    err.status = 401;
    err.code = 'INVALID_REFRESH_TOKEN';
    throw err;
  }

  // Reuse detection: if an already-revoked token is presented, revoke the entire family
  if (existing.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    await prisma.auditLog.create({
      data: {
        actorId: existing.userId,
        action: 'SECURITY_REFRESH_TOKEN_REUSE',
        meta: { familyId: existing.familyId, tokenId: existing.id }
      }
    });
    const err = new Error('Refresh token reuse detected');
    err.status = 401;
    err.code = 'REFRESH_TOKEN_REUSE';
    throw err;
  }

  if (existing.expiresAt <= new Date()) {
    const err = new Error('Refresh token expired');
    err.status = 401;
    err.code = 'REFRESH_TOKEN_EXPIRED';
    throw err;
  }

  const newRawToken = generateRawRefreshToken();
  const newTokenHash = hashRefreshToken(newRawToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const [, nextRecord] = await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        replacedBy: newTokenHash
      }
    }),
    prisma.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: newTokenHash,
        familyId: existing.familyId,
        expiresAt
      }
    })
  ]);

  const accessToken = signAccessToken({
    userId: existing.user.id,
    role: existing.user.role
  });

  return {
    user: existing.user,
    accessToken,
    refreshToken: newRawToken,
    refreshTokenRecord: nextRecord,
    expiresIn: ACCESS_TTL_SECONDS
  };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  const tokenHash = hashRefreshToken(rawToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}
