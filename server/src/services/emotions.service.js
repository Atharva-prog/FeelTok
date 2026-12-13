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

export async function getEmotionsBlockForUser(userId, period = 'weekly', now = new Date()) {
  const days = period === 'daily' ? 1 : 7;
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const since =
    days === 1
      ? startOfToday
      : new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  const blockedIds = await getBlockedUserIds(userId);
  const [recentActivities, allSentDates, checkins] = await Promise.all([
    prisma.emotionActivity.findMany({
      where: {
        createdAt: { gte: since },
        OR: [{ senderId: userId }, { recipientId: userId }],
        ...(blockedIds.length
          ? {
              AND: [
                { senderId: { notIn: blockedIds } },
                { OR: [{ recipientId: null }, { recipientId: { notIn: blockedIds } }] }
              ]
            }
          : {})
      }
    }),
    prisma.emotionActivity.findMany({
      where: { senderId: userId },
      select: { createdAt: true },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.dailyCheckin.findMany({
      where: { userId },
      select: { date: true },
      orderBy: { date: 'desc' }
    })
  ]);

  const counts = {};
  for (const h of HI_SIX) {
    counts[h.id] = { id: h.id, label: h.label, emoji: h.emoji, color: h.color, given: 0, received: 0 };
  }

  let totalGiven = 0;
  let totalReceived = 0;
  for (const act of recentActivities) {
    const entry = counts[act.emotion];
    if (!entry) continue;
    if (act.senderId === userId) {
      entry.given += 1;
      totalGiven += 1;
    }
    if (act.recipientId === userId && act.senderId !== userId) {
      entry.received += 1;
      totalReceived += 1;
    }
  }

  // Compute consecutive daily streak from check-ins or sent activities ending today or yesterday
  const activeDates = new Set([
    ...checkins.map((c) => c.date),
    ...allSentDates.map((a) => toDateKey(a.createdAt))
  ]);

  let streak = 0;
  let cursor = new Date(startOfToday);
  if (!activeDates.has(toDateKey(cursor))) {
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  while (activeDates.has(toDateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }

  return {
    period: period === 'daily' ? 'daily' : 'weekly',
    totalGiven,
    totalReceived,
    streak,
    emotions: HI_SIX.map((h) => counts[h.id])
  };
}

export async function getHappinessCalendar(userId, monthParam) {
  const now = new Date();
  const monthMatch = /^\d{4}-\d{2}$/.test(monthParam || '')
    ? monthParam
    : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const [yearStr, monStr] = monthMatch.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monStr) - 1;
  const start = new Date(Date.UTC(year, monthIndex, 1));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1));
  const daysInMonth = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));

  const blockedIds = await getBlockedUserIds(userId);
  const [checkins, activities] = await Promise.all([
    prisma.dailyCheckin.findMany({
      where: {
        userId,
        date: {
          gte: `${monthMatch}-01`,
          lte: `${monthMatch}-31`
        }
      }
    }),
    prisma.emotionActivity.findMany({
      where: {
        createdAt: { gte: start, lt: end },
        OR: [{ senderId: userId }, { recipientId: userId }],
        ...(blockedIds.length
          ? {
              AND: [
                { senderId: { notIn: blockedIds } },
                { OR: [{ recipientId: null }, { recipientId: { notIn: blockedIds } }] }
              ]
            }
          : {})
      },
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: { id: true, profile: { select: { handle: true, displayName: true } } } },
        recipient: { select: { id: true, profile: { select: { handle: true, displayName: true } } } }
      }
    })
  ]);

  const checkinByDate = Object.fromEntries(checkins.map((c) => [c.date, c]));
  const activitiesByDate = {};
  for (const act of activities) {
    const key = toDateKey(act.createdAt);
    if (!activitiesByDate[key]) activitiesByDate[key] = [];
    activitiesByDate[key].push(act);
  }

  const days = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${monthMatch}-${String(day).padStart(2, '0')}`;
    const checkin = checkinByDate[dateKey] || null;
    const dayActs = activitiesByDate[dateKey] || [];

    let dominantEmotion = checkin?.emotion || null;
    if (!dominantEmotion && dayActs.length > 0) {
      const freq = {};
      for (const a of dayActs) {
        freq[a.emotion] = (freq[a.emotion] || 0) + 1;
      }
      dominantEmotion = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
    }

    const meta = dominantEmotion ? HI_SIX_MAP[dominantEmotion] : null;
    days.push({
      date: dateKey,
      day,
      dominantEmotion,
      color: meta?.color || null,
      emoji: meta?.emoji || null,
      checkin,
      activityCount: dayActs.length,
      activities: dayActs
    });
  }

  return { month: monthMatch, days };
}
