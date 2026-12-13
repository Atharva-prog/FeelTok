import crypto from 'node:crypto';
import { prisma } from '../config/db.js';
import { env, getAllowedOrigins, isInviteOnly } from '../config/env.js';
import { assertAccountActive } from '../middleware/auth.js';
import { createNotification } from '../services/notification.service.js';
import { hashPassword, verifyPassword } from '../services/password.service.js';
import {
  issueTokenPair,
  revokeRefreshToken,
  rotateRefreshToken
} from '../services/token.service.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';

const REFRESH_COOKIE_NAME = 'feeltok_rt';

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth'
  });
}

function formatUserResponse(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    profile: user.profile || null,
    interests: user.interests ? user.interests.map((i) => i.vibe) : []
  };
}

export async function register(req, res, next) {
  try {
    const { email, password, handle, displayName, inviteCode } = req.body;

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return next(createHttpError(409, 'Email is already registered', 'EMAIL_TAKEN'));
    }

    const existingHandle = await prisma.profile.findUnique({ where: { handle } });
    if (existingHandle) {
      return next(createHttpError(409, 'Handle is already taken', 'HANDLE_TAKEN'));
    }

    const inviteOnly = isInviteOnly();
    const userCount = await prisma.user.count();
    const normalizedCode = (inviteCode || '').trim().toUpperCase();
    let matchedInvite = null;
    let role = 'user';

    if (inviteOnly && userCount === 0 && !normalizedCode) {
      // Allow first user to bootstrap as initial admin
      role = 'admin';
    } else if (inviteOnly || normalizedCode) {
      if (!normalizedCode) {
        return next(createHttpError(403, 'A valid invite code is required to register', 'INVITE_REQUIRED'));
      }
      matchedInvite = await prisma.invite.findUnique({ where: { code: normalizedCode } });
      if (
        !matchedInvite ||
        matchedInvite.status !== 'pending' ||
        matchedInvite.expiresAt <= new Date()
      ) {
        return next(createHttpError(400, 'Invite code is invalid or expired', 'INVALID_INVITE'));
      }
      if (matchedInvite.email && matchedInvite.email.toLowerCase() !== email) {
        return next(createHttpError(403, 'Invite code was issued for a different email', 'INVITE_EMAIL_MISMATCH'));
      }
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role,
        profile: {
          create: {
            handle,
            displayName: stripHtml(displayName),
            currentVibe: 'calm'
          }
        }
      },
      include: {
        profile: true,
        interests: true
      }
    });

    if (matchedInvite) {
      await prisma.invite.update({
        where: { id: matchedInvite.id },
        data: {
          status: 'accepted',
          acceptedById: user.id,
          acceptedAt: new Date()
        }
      });
      await createNotification({
        userId: matchedInvite.inviterId,
        type: 'invite_accepted',
        actorId: user.id
      });
    }

    if (role === 'admin' && inviteOnly && userCount === 0) {
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'SYSTEM_BOOTSTRAP_ADMIN',
          meta: { email }
        }
      });
    }

    const tokens = await issueTokenPair(user);
    setRefreshCookie(res, tokens.refreshToken);

    return res.status(201).json({
      user: formatUserResponse(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true, interests: true }
    });

    if (!user) {
      return next(createHttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    await assertAccountActive(user.id);

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const waitSeconds = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
      return next(
        createHttpError(
          429,
          `Account temporarily locked due to failed logins. Retry in ${waitSeconds}s`,
          'ACCOUNT_LOCKED'
        )
      );
    }

    if (!user.passwordHash) {
      return next(
        createHttpError(401, 'Use Google sign-in for this account', 'OAUTH_ACCOUNT_ONLY')
      );
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      let lockedUntil = null;
      if (attempts >= 5) {
        const delayMs = Math.min(30_000 * 2 ** (attempts - 5), 15 * 60 * 1000);
        lockedUntil = new Date(Date.now() + delayMs);
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: attempts, lockedUntil }
      });

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: lockedUntil ? 'SECURITY_ACCOUNT_LOCKED' : 'SECURITY_FAILED_LOGIN',
          meta: { attempts }
        }
      });

      return next(createHttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null }
      });
    }

    const tokens = await issueTokenPair(user);
    setRefreshCookie(res, tokens.refreshToken);

    return res.json({
      user: formatUserResponse(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const bodyToken = req.body?.refreshToken;

    // Section 7.2: SameSite cookies plus a CSRF header on the refresh endpoint
    if (cookieToken && !bodyToken) {
      const csrfHeader = req.headers['x-csrf-token'];
      if (!csrfHeader) {
        return next(createHttpError(403, 'Missing CSRF protection header', 'CSRF_REQUIRED'));
      }
    }

    const rawToken = bodyToken || cookieToken;
    if (!rawToken) {
      return next(createHttpError(401, 'Refresh token missing', 'UNAUTHORIZED'));
    }

    const rotated = await rotateRefreshToken(rawToken);
    await assertAccountActive(rotated.user.id);
    const fullUser = await prisma.user.findUnique({
      where: { id: rotated.user.id },
      include: { profile: true, interests: true }
    });

    setRefreshCookie(res, rotated.refreshToken);

    return res.json({
      user: formatUserResponse(fullUser),
      accessToken: rotated.accessToken,
      refreshToken: rotated.refreshToken,
      expiresIn: rotated.expiresIn
    });
  } catch (err) {
    if (err.code === 'REFRESH_TOKEN_REUSE') {
      clearRefreshCookie(res);
    }
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const rawToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawToken) {
      await revokeRefreshToken(rawToken);
    }
    clearRefreshCookie(res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export function googleAuthRedirect(_req, res, next) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return next(
      createHttpError(501, 'Google OAuth is not configured on this server', 'OAUTH_NOT_CONFIGURED')
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('feeltok_oauth_state', state, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000
  });

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account'
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function googleAuthCallback(req, res, next) {
  try {
    const { code, state } = req.query;
    const savedState = req.cookies?.feeltok_oauth_state;

    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return next(createHttpError(501, 'Google OAuth is not configured', 'OAUTH_NOT_CONFIGURED'));
    }
    if (!code || !state || !savedState || state !== savedState) {
      return next(createHttpError(400, 'Invalid OAuth state or code', 'OAUTH_INVALID_STATE'));
    }

    res.clearCookie('feeltok_oauth_state');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code'
      })
    });

    if (!tokenRes.ok) {
      return next(createHttpError(401, 'Google OAuth token exchange failed', 'OAUTH_FAILED'));
    }

    const tokenJson = await tokenRes.json();
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` }
    });

    if (!profileRes.ok) {
      return next(createHttpError(401, 'Failed to fetch Google user profile', 'OAUTH_FAILED'));
    }

    const googleUser = await profileRes.json();
    if (!googleUser.email) {
      return next(createHttpError(400, 'Google account did not return an email', 'OAUTH_NO_EMAIL'));
    }

    const email = googleUser.email.toLowerCase();
    let user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true, interests: true }
    });

    if (!user) {
      const baseHandle = (googleUser.email.split('@')[0] || 'viber')
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .toLowerCase()
        .slice(0, 20);
      const uniqueHandle = `${baseHandle}_${crypto.randomBytes(2).toString('hex')}`;

      user = await prisma.user.create({
        data: {
          email,
          passwordHash: null,
          googleId: googleUser.sub,
          role: 'user',
          profile: {
            create: {
              handle: uniqueHandle,
              displayName: stripHtml(googleUser.name || baseHandle),
              avatarUrl: googleUser.picture || '',
              currentVibe: 'calm'
            }
          }
        },
        include: { profile: true, interests: true }
      });
    } else if (!user.googleId && googleUser.sub) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId: googleUser.sub },
        include: { profile: true, interests: true }
      });
    }

    const tokens = await issueTokenPair(user);
    setRefreshCookie(res, tokens.refreshToken);

    const origin = getAllowedOrigins()[0] || 'http://localhost:5173';
    return res.redirect(`${origin}/`);
  } catch (err) {
    return next(err);
  }
}
