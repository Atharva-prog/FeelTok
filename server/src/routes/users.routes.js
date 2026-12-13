import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { interestsSchema, updateProfileSchema } from '../validators/index.js';
import {
  getMe,
  getProfileByHandle,
  getSuggestions,
  saveInterests,
  updateMe
} from '../controllers/users.controller.js';
import { getFollowers, getFollowing } from '../controllers/follows.controller.js';

const router = Router();

router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validate(updateProfileSchema), updateMe);
router.put('/me/interests', requireAuth, validate(interestsSchema), saveInterests);
router.get('/suggestions', requireAuth, getSuggestions);

router.get('/:id/followers', optionalAuth, getFollowers);
router.get('/:id/following', optionalAuth, getFollowing);
router.get('/:handle', optionalAuth, getProfileByHandle);

export default router;
