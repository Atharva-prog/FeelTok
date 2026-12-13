import { Router } from 'express';
import { loginSchema, registerSchema } from '../validators/index.js';
import { validate } from '../middleware/validate.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';
import {
  googleAuthCallback,
  googleAuthRedirect,
  login,
  logout,
  refresh,
  register
} from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', loginRateLimiter, validate(loginSchema), login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/google', googleAuthRedirect);
router.get('/google/callback', googleAuthCallback);

export default router;
