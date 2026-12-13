import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { feedQuerySchema } from '../validators/index.js';
import { getFeed } from '../controllers/feed.controller.js';

const router = Router();

router.get('/', optionalAuth, validate(feedQuerySchema, 'query'), getFeed);

export default router;
