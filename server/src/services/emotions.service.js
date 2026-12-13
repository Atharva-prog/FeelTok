import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { prisma } from '../config/db.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';

function toDateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

export function computeEmotionsIndex(activities, userId, now = new Date()) {
  const cutoff7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const cutoff30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const breakdown = {};
  for (const h of HI_SIX) {
    breakdown[h.id] = {
      id: h.id,
      label: h.label,
      emoji: h.emoji,
      color: h.color,
      weight: h.weight,
      given: 0,
      received: 0,
      total: 0,
      points: 0
    };
  }

  // Build 7-day daily buckets (oldest -> today)
  const dayBuckets = [];
  const dayMap = {};
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = toDateKey(d);
    const bucket = { date: key, label: key.slice(5), count: 0, points: 0 };
    dayBuckets.push(bucket);
    dayMap[key] = bucket;
  }

  let totalScore = 0;
  let givenScore = 0;
  let receivedScore = 0;
  let score7d = 0;
  let score30d = 0;
  let count7d = 0;
  let count30d = 0;

  for (const act of activities) {
    const meta = HI_SIX_MAP[act.emotion];
    if (!meta) continue;
    const w = meta.weight;
    const isSender = act.senderId === userId;
    const isRecipient = act.recipientId === userId;

    const entry = breakdown[act.emotion];
    if (isSender) {
      entry.given += 1;
      givenScore += w;
    }
    if (isRecipient && !isSender) {
      entry.received += 1;
      receivedScore += w;
    }
    entry.total += 1;
    entry.points += w;
    totalScore += w;

    const createdAt = new Date(act.createdAt);
    if (createdAt >= cutoff30) {
      score30d += w;
      count30d += 1;
    }
    if (createdAt >= cutoff7) {
      score7d += w;
      count7d += 1;
      const key = toDateKey(createdAt);
      if (dayMap[key]) {
        dayMap[key].count += 1;
        dayMap[key].points += w;
      }
    }
  }

  return {
    score: totalScore,
    givenScore,
    receivedScore,
    totalActivities: activities.length,
    trends: {
      days7: { score: score7d, count: count7d, daily: dayBuckets },
      days30: { score: score30d, count: count30d }
    },
    breakdown: HI_SIX.map((h) => breakdown[h.id])
  };
}

export async function getEmotionsIndexForUser(targetUserId, viewerId = null) {
  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

  const activities = await prisma.emotionActivity.findMany({
    where: {
      OR: [{ senderId: targetUserId }, { recipientId: targetUserId }],
      ...(blockedIds.length
        ? {
            AND: [
              { senderId: { notIn: blockedIds } },
              { OR: [{ recipientId: null }, { recipientId: { notIn: blockedIds } }] }
            ]
          }
        : {})
    },
    orderBy: { createdAt: 'desc' }
  });

  return computeEmotionsIndex(activities, targetUserId);
}
