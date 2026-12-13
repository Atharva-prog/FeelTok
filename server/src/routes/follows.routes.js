import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { blockCheck } from '../middleware/blockCheck.js';
import { followUser, unfollowUser } from '../controllers/follows.controller.js';

const router = Router();

router.post('/:userId', requireAuth, blockCheck('userId'), followUser);
router.delete('/:userId', requireAuth, unfollowUser);

export default router;
