import { prisma, disconnectPrisma } from '../src/config/db.js';
import { hashPassword } from '../src/services/password.service.js';
import { encrypt } from '../src/services/crypto.service.js';

export async function seedDatabase() {
  console.log('Seeding FeelTok database...');

  const usersData = [
    {
      email: 'admin@feeltok.app',
      password: 'AdminFeelTok!2026',
      role: 'admin',
      handle: 'feeltok_admin',
      displayName: 'FeelTok Guardian',
      bio: 'Keeping the vibes safe, kind, and radiant.',
      currentVibe: 'focused',
      story: 'Here to nurture kindness, mindfulness, and appreciation across every circle.',
      relationshipRole: 'Mentor',
      heroEmotion: 'mindfulness',
      interests: ['focused', 'calm', 'grateful', 'inspired']
    },
    {
      email: 'maya@feeltok.app',
      password: 'MayaGlow!2026',
      role: 'user',
      handle: 'maya_glow',
      displayName: 'Maya Lin',
      bio: 'Golden hour playlists, matcha mornings, and soft purple skies.',
      currentVibe: 'cozy',
      story: 'Celebrating small daily wins with family, close friends, and tea.',
      relationshipRole: 'Friend',
      heroEmotion: 'gratitude',
      interests: ['cozy', 'calm', 'inspired', 'chill']
    },
    {
      email: 'leo@feeltok.app',
      password: 'LeoPulse!2026',
      role: 'user',
      handle: 'leo_pulse',
      displayName: 'Leo Vance',
      bio: 'Late-night synth beats and high-voltage workouts.',
      currentVibe: 'energetic',
      story: 'Showing up for teammates and thanking the people who keep us moving.',
      relationshipRole: 'Colleague',
      heroEmotion: 'appreciation',
      interests: ['energetic', 'hype', 'happy', 'focused']
    },
    {
      email: 'zara@feeltok.app',
      password: 'ZaraMoon!2026',
      role: 'user',
      handle: 'zara_moon',
      displayName: 'Zara Noor',
      bio: 'Sketching dreams under neon rain.',
      currentVibe: 'inspired',
      story: 'Turning everyday moments of love and empathy into art.',
      relationshipRole: 'Teacher',
      heroEmotion: 'love',
      interests: ['inspired', 'nostalgic', 'melancholy', 'calm']
    }
  ];

  const createdUsers = {};
  for (const u of usersData) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      createdUsers[u.handle] = existing;
      continue;
    }

    const passwordHash = await hashPassword(u.password);
    const user = await prisma.user.create({
      data: {
        email: u.email,
        passwordHash,
        role: u.role,
        profile: {
          create: {
            handle: u.handle,
            displayName: u.displayName,
            bio: u.bio,
            currentVibe: u.currentVibe,
            story: u.story,
            relationshipRole: u.relationshipRole,
            heroEmotion: u.heroEmotion
          }
        },
        interests: {
          create: u.interests.map((vibe) => ({ vibe }))
        }
      }
    });
    createdUsers[u.handle] = user;
  }

  const maya = createdUsers.maya_glow;
  const leo = createdUsers.leo_pulse;
  const zara = createdUsers.zara_moon;

  // Follow graph
  const followPairs = [
    [maya.id, leo.id],
    [maya.id, zara.id],
    [leo.id, maya.id],
    [zara.id, maya.id]
  ];
  for (const [followerId, followeeId] of followPairs) {
    await prisma.follow.upsert({
      where: { followerId_followeeId: { followerId, followeeId } },
      create: { followerId, followeeId },
      update: {}
    });
  }

  // Posts
  const existingPosts = await prisma.post.count();
  if (existingPosts === 0) {
    const post1 = await prisma.post.create({
      data: {
        authorId: maya.id,
        caption: 'Rain on the window and lo-fi chords tonight. Drop your current mood #cozy #nightvibes',
        vibe: 'cozy',
        emotion: 'gratitude',
        visibility: 'public'
      }
    });
    await prisma.post.create({
      data: {
        authorId: leo.id,
        caption: 'Just finished a 10K run with the gold sunset hitting the skyline! #fitness #energy',
        vibe: 'energetic',
        emotion: 'appreciation',
        visibility: 'public'
      }
    });
    await prisma.post.create({
      data: {
        authorId: zara.id,
        caption: 'Painted a violet galaxy canvas for the weekend exhibition #art #inspired',
        vibe: 'inspired',
        emotion: 'love',
        visibility: 'public'
      }
    });
    await prisma.post.create({
      data: {
        authorId: maya.id,
        caption: 'Deep breath in, slow exhale out. Wishing everyone a gentle week #calm',
        vibe: 'calm',
        emotion: 'mindfulness',
        visibility: 'followers'
      }
    });

    await prisma.reaction.create({
      data: { postId: post1.id, userId: leo.id, type: 'sparkle' }
    });
    await prisma.comment.create({
      data: {
        postId: post1.id,
        authorId: zara.id,
        body: 'This cozy energy is exactly what I needed tonight!'
      }
    });
  }

  // Direct encrypted conversation between Maya and Leo
  const existingConvs = await prisma.conversation.count();
  if (existingConvs === 0) {
    const conv = await prisma.conversation.create({
      data: {
        type: 'direct',
        members: {
          create: [{ userId: maya.id }, { userId: leo.id }]
        }
      }
    });

    const enc1 = encrypt('Hey Leo! Loved your sunset run vibe post today.');
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        senderId: maya.id,
        ciphertext: enc1.ct,
        iv: enc1.iv,
        authTag: enc1.tag,
        keyId: enc1.keyId,
        clientMessageId: 'seed-msg-1'
      }
    });

    const enc2 = encrypt('Thanks Maya! Sending calm & golden vibes your way.');
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        senderId: leo.id,
        ciphertext: enc2.ct,
        iv: enc2.iv,
        authTag: enc2.tag,
        keyId: enc2.keyId,
        clientMessageId: 'seed-msg-2'
      }
    });

    const groupConv = await prisma.conversation.create({
      data: {
        type: 'group',
        name: 'Hi Six Circle',
        createdById: maya.id,
        members: {
          create: [
            { userId: maya.id, role: 'owner' },
            { userId: leo.id, role: 'member' },
            { userId: zara.id, role: 'member' }
          ]
        }
      }
    });

    const grpEnc = encrypt('Welcome everyone to our Hi Six gratitude & support circle!');
    await prisma.message.create({
      data: {
        conversationId: groupConv.id,
        senderId: maya.id,
        ciphertext: grpEnc.ct,
        iv: grpEnc.iv,
        authTag: grpEnc.tag,
        keyId: grpEnc.keyId,
        clientMessageId: 'seed-grp-1'
      }
    });
  }

  // Emotion activities (Hi Six)
  const existingActivities = await prisma.emotionActivity.count();
  if (existingActivities === 0) {
    await prisma.emotionActivity.createMany({
      data: [
        {
          senderId: maya.id,
          recipientId: leo.id,
          emotion: 'appreciation',
          message: 'Thank you for cheering everyone on during morning runs!'
        },
        {
          senderId: leo.id,
          recipientId: maya.id,
          emotion: 'gratitude',
          message: 'Grateful for your lo-fi playlists and calm energy.'
        },
        {
          senderId: zara.id,
          recipientId: maya.id,
          emotion: 'love',
          message: 'Sending warmth and encouragement for your week!'
        },
        {
          senderId: maya.id,
          recipientId: null,
          emotion: 'mindfulness',
          message: 'Five mindful breaths before starting the day.'
        }
      ]
    });
  }

  // Daily happiness check-ins
  const existingCheckins = await prisma.dailyCheckin.count();
  if (existingCheckins === 0) {
    const today = new Date();
    const fmt = (offset) => new Date(today.getTime() - offset * 86400000).toISOString().slice(0, 10);
    await prisma.dailyCheckin.createMany({
      data: [
        { userId: maya.id, date: fmt(0), emotion: 'gratitude', note: 'Sunny morning tea' },
        { userId: maya.id, date: fmt(1), emotion: 'mindfulness', note: 'Evening reflection' },
        { userId: maya.id, date: fmt(2), emotion: 'love', note: 'Family video call' },
        { userId: leo.id, date: fmt(0), emotion: 'appreciation', note: 'Team high-fives' }
      ]
    });
  }

  // Sample invite code for INVITE_ONLY=true demo onboarding
  const adminUser = createdUsers.feeltok_admin;
  const existingInvites = await prisma.invite.count();
  if (existingInvites === 0) {
    await prisma.invite.create({
      data: {
        code: 'FEELTOK-WELCOME-1',
        inviterId: maya.id,
        status: 'pending',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });
  }

  // Curated Hi Six Stories
  const existingStories = await prisma.story.count();
  if (existingStories === 0 && adminUser) {
    const now = Date.now();
    await prisma.story.createMany({
      data: [
        {
          title: 'The Quiet Power of Gratitude Notes',
          body: 'Taking sixty seconds to tell a friend, parent, or helper why they mattered today deepens trust and lifts both hearts.',
          emotion: 'gratitude',
          status: 'published',
          publishedAt: new Date(now - 3600000),
          authorId: adminUser.id
        },
        {
          title: 'How a Gentle Apology Rebuilds Bridges',
          body: 'An honest apology without excuses makes space for healing between family, colleagues, and lifelong friends.',
          emotion: 'apology',
          status: 'published',
          publishedAt: new Date(now - 7200000),
          authorId: adminUser.id
        },
        {
          title: 'Mindful Mornings in Five Breaths',
          body: 'Before checking notifications, pause for five slow breaths and notice one peaceful sound around you.',
          emotion: 'mindfulness',
          status: 'published',
          publishedAt: new Date(now - 10800000),
          authorId: adminUser.id
        },
        {
          title: 'Celebrating Everyday Helpers With Appreciation',
          body: 'From bus drivers to domestic helpers and teachers, recognizing quiet consistency turns ordinary days golden.',
          emotion: 'appreciation',
          status: 'published',
          publishedAt: new Date(now - 14400000),
          authorId: adminUser.id
        },
        {
          title: 'Showing Love Through Small Check-Ins',
          body: 'A two-line check-in asking how someone truly feels today can turn an exhausting week around.',
          emotion: 'love',
          status: 'published',
          publishedAt: new Date(now - 18000000),
          authorId: adminUser.id
        },
        {
          title: 'Why Saying Thank You Never Gets Old',
          body: 'Gratitude spoken aloud turns invisible effort into shared warmth across homes and workplaces.',
          emotion: 'thank_you',
          status: 'published',
          publishedAt: new Date(now - 21600000),
          authorId: adminUser.id
        }
      ]
    });
  }

  console.log('Seed completed! Demo logins: maya@feeltok.app / MayaGlow!2026 | admin@feeltok.app / AdminFeelTok!2026');
}

const isDirectRun = process.argv[1]?.replace(/\\/g, '/').endsWith('/prisma/seed.js');
if (isDirectRun) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await disconnectPrisma();
    });
}
