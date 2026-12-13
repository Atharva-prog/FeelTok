import { z } from 'zod';
import {
  HI_SIX_IDS,
  LIMITS,
  POST_VISIBILITIES,
  REACTION_TYPES,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  VIBE_IDS
} from './constants.js';

export const vibeEnum = z.enum(VIBE_IDS);
export const hiSixEnum = z.enum(HI_SIX_IDS);
export const visibilityEnum = z.enum(POST_VISIBILITIES);
export const reactionEnum = z.enum(REACTION_TYPES);

export const handleSchema = z
  .string()
  .trim()
  .min(3, 'Handle must be at least 3 characters')
  .max(LIMITS.MAX_HANDLE_LENGTH, `Handle must be at most ${LIMITS.MAX_HANDLE_LENGTH} characters`)
  .regex(/^[a-zA-Z0-9_]+$/, 'Handle can only contain letters, numbers, and underscores')
  .transform((v) => v.toLowerCase());

export const registerSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  handle: handleSchema,
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required')
    .max(LIMITS.MAX_DISPLAY_NAME_LENGTH),
  inviteCode: z.string().trim().max(64).optional().default('')
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128)
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(LIMITS.MAX_DISPLAY_NAME_LENGTH).optional(),
  bio: z.string().trim().max(LIMITS.MAX_BIO_LENGTH).optional(),
  avatarUrl: z.string().url().max(500).or(z.literal('')).optional(),
  currentVibe: vibeEnum.optional(),
  story: z.string().trim().max(LIMITS.MAX_STORY_LENGTH).optional(),
  relationshipRole: z.string().trim().max(40).optional(),
  heroEmotion: hiSixEnum.optional().nullable()
});

export const interestsSchema = z.object({
  vibes: z
    .array(vibeEnum)
    .min(LIMITS.MIN_INTERESTS, `Select at least ${LIMITS.MIN_INTERESTS} vibes`)
    .max(LIMITS.MAX_INTERESTS)
    .transform((arr) => [...new Set(arr)])
    .refine((arr) => arr.length >= LIMITS.MIN_INTERESTS, {
      message: `Select at least ${LIMITS.MIN_INTERESTS} unique vibes`
    })
});

export const createPostSchema = z.object({
  caption: z
    .string()
    .trim()
    .min(1, 'Caption is required')
    .max(LIMITS.MAX_CAPTION_LENGTH, `Caption must be at most ${LIMITS.MAX_CAPTION_LENGTH} characters`),
  vibe: vibeEnum,
  emotion: hiSixEnum.optional().nullable(),
  visibility: visibilityEnum.default('public'),
  mediaUrl: z.string().max(1000).optional().nullable()
});

export const updatePostSchema = z.object({
  caption: z.string().trim().min(1).max(LIMITS.MAX_CAPTION_LENGTH).optional(),
  vibe: vibeEnum.optional(),
  emotion: hiSixEnum.optional().nullable(),
  visibility: visibilityEnum.optional()
});

export const reactionSchema = z.object({
  type: reactionEnum
});

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(LIMITS.MAX_COMMENT_LENGTH)
});

export const uploadSignSchema = z.object({
  contentType: z.enum(LIMITS.ALLOWED_IMAGE_TYPES),
  sizeBytes: z.number().int().positive().max(LIMITS.MAX_UPLOAD_BYTES, 'Max file size is 5 MB')
});

export const createConversationSchema = z.object({
  recipientId: z.string().min(1, 'recipientId is required')
});

export const sendMessageSchema = z.object({
  conversationId: z.string().min(1),
  clientMessageId: z.string().min(1).max(100),
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(LIMITS.MAX_MESSAGE_LENGTH, `Message must be at most ${LIMITS.MAX_MESSAGE_LENGTH} characters`)
});

export const deliveredMessageSchema = z.object({
  messageId: z.string().min(1)
});

export const readMessagesSchema = z.object({
  conversationId: z.string().min(1),
  upToMessageId: z.string().min(1)
});

export const typingSchema = z.object({
  conversationId: z.string().min(1)
});

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.string().min(1),
  reason: z.string().trim().min(3, 'Please provide a reason').max(500)
});

export const adminReportUpdateSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  removeTarget: z.boolean().optional()
});

export const searchQuerySchema = z.object({
  q: z.string().trim().max(100).default(''),
  type: z.enum(['people', 'hashtags', 'vibes']).default('people')
});

export const createEmotionActivitySchema = z.object({
  emotion: hiSixEnum,
  recipientId: z.string().min(1).optional().nullable(),
  conversationId: z.string().min(1).optional().nullable(),
  message: z.string().trim().max(500, 'Message must be at most 500 characters').optional().default('')
});

export const dailyCheckinSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  emotion: hiSixEnum,
  note: z.string().trim().max(300, 'Note must be at most 300 characters').optional().default('')
});

export const createInviteSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal(''))
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(60),
  memberIds: z.array(z.string().min(1)).min(1, 'Select at least 1 member').max(49),
  avatarUrl: z.string().max(500).optional().nullable()
});

export const renameGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(60)
});

export const addGroupMembersSchema = z.object({
  memberIds: z.array(z.string().min(1)).min(1).max(49)
});

export const registerDeviceTokenSchema = z.object({
  token: z.string().trim().min(10, 'Push token is required').max(300),
  platform: z.enum(['ios', 'android', 'web']).default('android')
});

export const updateNotificationPreferencesSchema = z.object({
  feelsEnabled: z.boolean().optional(),
  messagesEnabled: z.boolean().optional(),
  invitesEnabled: z.boolean().optional(),
  dailyReminderEnabled: z.boolean().optional(),
  reminderHour: z.number().int().min(0).max(23).optional(),
  pushOptOut: z.boolean().optional()
});

export const createStorySchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(140),
  body: z.string().trim().min(10, 'Story body is required').max(8000),
  emotion: hiSixEnum,
  coverUrl: z.string().url().max(500).optional().nullable().or(z.literal('')),
  status: z.enum(['draft', 'published']).default('draft')
});

export const updateStorySchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  body: z.string().trim().min(10).max(8000).optional(),
  emotion: hiSixEnum.optional(),
  coverUrl: z.string().url().max(500).optional().nullable().or(z.literal('')),
  status: z.enum(['draft', 'published']).optional()
});

export const adminUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'banned']),
  reason: z.string().trim().max(300).optional().default(''),
  durationHours: z.coerce.number().int().min(1).max(8760).optional()
});
