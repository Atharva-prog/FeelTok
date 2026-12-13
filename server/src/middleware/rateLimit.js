import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Section 7.2: login 5 per minute per IP, API 100 per minute
export const loginRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => env.NODE_ENV === 'test' && req.headers['x-test-ratelimit'] !== 'true',
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many login attempts. Please wait a minute and try again.'
  }
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => env.NODE_ENV === 'test' && req.headers['x-test-ratelimit'] !== 'true',
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down.'
  }
});

export const inviteRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => env.NODE_ENV === 'test' && req.headers['x-test-ratelimit'] !== 'true',
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many invite requests. Please wait a minute.'
  }
});
