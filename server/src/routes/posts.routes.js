import { Router } from 'express';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  commentSchema,
  reactionSchema,
  updatePostSchema
} from '../validators/index.js';
import {
  addComment,
  deletePost,
  getPost,
  removeReaction,
  setReaction,
  updatePost
} from '../controllers/posts.controller.js';

const router = Router();

router.get('/:id', optionalAuth, getPost);
router.patch('/:id', requireAuth, validate(updatePostSchema), updatePost);
router.delete('/:id', requireAuth, deletePost);
router.put('/:id/reaction', requireAuth, validate(reactionSchema), setReaction);
router.delete('/:id/reaction', requireAuth, removeReaction);
router.post('/:id/comments', requireAuth, validate(commentSchema), addComment);

export default router;
