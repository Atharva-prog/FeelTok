import { Router } from 'express';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createEmotionActivitySchema } from '../validators/index.js';
import {
  createActivity,
  getEmotionsBlock,
  getIndexByHandle,
  getMyIndex,
  listActivities
} from '../controllers/emotions.controller.js';

const router = Router();

router.post('/activities', requireAuth, validate(createEmotionActivitySchema), createActivity);
router.get('/activities', requireAuth, listActivities);
router.get('/block', requireAuth, getEmotionsBlock);
router.get('/index', requireAuth, getMyIndex);
router.get('/index/:handle', optionalAuth, getIndexByHandle);

export default router;
