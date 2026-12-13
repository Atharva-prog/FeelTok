import { z } from 'zod';
import { hiSixEnum } from '@feeltok/shared/schemas';
export * from '@feeltok/shared/schemas';

export const notificationsReadSchema = z.object({
  ids: z.array(z.string().min(1)).optional()
});

export const feedQuerySchema = z.object({
  filter: z.enum(['all', 'following', 'discover']).optional().default('all'),
  vibe: z.string().optional(),
  emotion: hiSixEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20)
});
