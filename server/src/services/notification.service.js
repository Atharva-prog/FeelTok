import { prisma } from '../config/db.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';
import { isUserOnline } from '../sockets/presence.js';

let ioInstance = null;
let customPushTransport = null;

export function setNotificationIo(io) {
  ioInstance = io;
}

export function setPushTransportForTest(fn) {
  customPushTransport = fn;
}

export async function getOrCreatePreferences(userId) {
  let pref = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!pref) {
    pref = await prisma.notificationPreference.create({ data: { userId } });
  }
  return pref;
}

function isPreferenceAllowed(pref, type) {
  if (!pref || pref.pushOptOut) return false;
  if (type === 'feel') return pref.feelsEnabled;
  if (type === 'message') return pref.messagesEnabled;
  if (type === 'invite_accepted') return pref.invitesEnabled;
  if (type === 'daily_reminder') return pref.dailyReminderEnabled;
  return true;
}

export async function sendExpoPush({ tokens, title, body, data = {} }) {
  const validTokens = (tokens || []).filter(Boolean);
  if (validTokens.length === 0) return { sent: 0 };

  const messages = validTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data
  }));

  if (customPushTransport) {
    await customPushTransport(messages);
    return { sent: messages.length };
  }

  // Never perform real network requests during automated tests
  if (process.env.NODE_ENV === 'test') {
    return { sent: messages.length, simulated: true };
  }

  const pushUrl = process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push/send';
  try {
    await fetch(pushUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(messages)
    });
    return { sent: messages.length };
  } catch {
    return { sent: 0, error: true };
  }
}

async function dispatchPushForUser(userId, type, { title, body, data }) {
  const pref = await getOrCreatePreferences(userId);
  if (!isPreferenceAllowed(pref, type)) {
    return { sent: 0, skipped: true };
  }
  const devices = await prisma.deviceToken.findMany({
    where: { userId, enabled: true },
    select: { token: true }
  });
  if (devices.length === 0) return { sent: 0 };
  return sendExpoPush({
    tokens: devices.map((d) => d.token),
    title,
    body,
    data
  });
}

function describeNotificationPush(type, actorHandle) {
  if (type === 'feel') {
    return { title: 'New Feel on FeelTok', body: `@${actorHandle} sent you a Hi Six Feel!` };
  }
  if (type === 'invite_accepted') {
    return { title: 'Invite Accepted!', body: `@${actorHandle} joined FeelTok with your invite.` };
  }
  if (type === 'follow') {
    return { title: 'New Follower', body: `@${actorHandle} started following you.` };
  }
  if (type === 'reaction') {
    return { title: 'Post Reaction', body: `@${actorHandle} reacted to your vibe post.` };
  }
  if (type === 'comment') {
    return { title: 'New Comment', body: `@${actorHandle} commented on your vibe post.` };
  }
  return { title: 'FeelTok Alert', body: `@${actorHandle} interacted with you.` };
}

export async function createNotification({ userId, type, actorId, postId = null }) {
  if (!userId || !actorId || userId === actorId) {
    return null;
  }
  if (await isBlockedBetween(userId, actorId)) {
    return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      actorId,
      postId
    },
    include: {
      actor: {
        select: {
          id: true,
          profile: {
            select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
          }
        }
      },
      post: {
        select: { id: true, caption: true, vibe: true }
      }
    }
  });

  if (ioInstance) {
    ioInstance.to(`user:${userId}`).emit('notification:new', {
      id: notification.id,
      type: notification.type,
      actorId: notification.actorId,
      postId: notification.postId,
      createdAt: notification.createdAt,
      actor: notification.actor
    });
  }

  const actorHandle = notification.actor?.profile?.handle || 'someone';
  const pushCopy = describeNotificationPush(type, actorHandle);
  await dispatchPushForUser(userId, type, {
    ...pushCopy,
    data: { type, notificationId: notification.id, postId }
  });

  return notification;
}

export async function notifyOfflineMessage({ conversationId, senderId, recipientIds }) {
  if (!recipientIds?.length) return { notified: 0 };
  const senderProfile = await prisma.profile.findUnique({
    where: { userId: senderId },
    select: { handle: true }
  });
  const handle = senderProfile?.handle || 'someone';

  let notified = 0;
  for (const recipientId of recipientIds) {
    if (recipientId === senderId) continue;
    if (isUserOnline(recipientId)) continue;
    const res = await dispatchPushForUser(recipientId, 'message', {
      title: 'New Encrypted Message',
      body: `@${handle} sent you a message on FeelTok`,
      data: { type: 'message', conversationId }
    });
    if (res.sent > 0) notified += 1;
  }
  return { notified };
}

export async function runDailyCheckinReminders(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const users = await prisma.user.findMany({
    where: {
      deviceTokens: { some: { enabled: true } }
    },
    select: {
      id: true,
      dailyCheckins: { where: { date: today }, select: { id: true } },
      notificationPref: true
    }
  });

  let sentUsers = 0;
  for (const u of users) {
    if (u.dailyCheckins.length > 0) continue;
    const pref = u.notificationPref || { dailyReminderEnabled: true, pushOptOut: false };
    if (pref.pushOptOut || !pref.dailyReminderEnabled) continue;

    const res = await dispatchPushForUser(u.id, 'daily_reminder', {
      title: 'Daily Happiness Check-In',
      body: 'Take 10 seconds to log your Hi Six emotion on your Happiness Calendar!',
      data: { type: 'daily_reminder', date: today }
    });
    if (res.sent > 0) sentUsers += 1;
  }

  return { date: today, remindedCount: sentUsers };
}

export function startDailyReminderJob(intervalMs = 60 * 60 * 1000) {
  let lastRunDate = '';
  const timer = setInterval(async () => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (now.getUTCHours() >= 20 && lastRunDate !== today) {
      lastRunDate = today;
      await runDailyCheckinReminders(now).catch(() => {});
    }
  }, intervalMs);
  timer.unref?.();
  return timer;
}
