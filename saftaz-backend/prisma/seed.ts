/**
 * Development / staging seed data for SAFTAZ.MN.
 * Idempotent: safe to run more than once (`npm run db:seed`).
 */
import {
  GiveawayStatus,
  PrismaClient,
  Role,
  SocialPlatform,
  StreamStatus,
  StreamerMemberRole,
  VideoCategory,
} from '@prisma/client';
import { seedHeroes } from './seed-heroes';
import { addDays, checkinReward, dayToDate, ubDay } from '../src/community/earn.util';

const prisma = new PrismaClient();

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

const SOCIALS: { platform: SocialPlatform; url: string; handle: string }[] = [
  { platform: 'youtube', url: 'https://www.youtube.com/@saftaz', handle: '@saftaz' },
  { platform: 'kick', url: 'https://kick.com/saftaz', handle: 'saftaz' },
  { platform: 'twitch', url: 'https://www.twitch.tv/saftaz', handle: 'saftaz' },
  { platform: 'facebook', url: 'https://www.facebook.com/saftaz', handle: 'Saftaz' },
  { platform: 'instagram', url: 'https://www.instagram.com/saftaz', handle: '@saftaz' },
  { platform: 'tiktok', url: 'https://www.tiktok.com/@saftaz', handle: '@saftaz' },
  { platform: 'discord', url: 'https://discord.gg/saftaz', handle: 'SAFTAZ Community' },
];

const VIDEOS: { title: string; category: VideoCategory; ytId: string; duration: number; views: number; ago: number }[] = [
  { title: 'Mythic Glory хүрсэн тэр өдөр — бүтэн highlight', category: 'HIGHLIGHT', ytId: 'sample-01', duration: 742, views: 48210, ago: 2 },
  { title: 'Ling 1v5 clutch — Ranked game', category: 'CLIP', ytId: 'sample-02', duration: 58, views: 31544, ago: 4 },
  { title: 'Gold lane-д хэрхэн давуу тал авах вэ? (Guide)', category: 'GUIDE', ytId: 'sample-03', duration: 905, views: 12077, ago: 6 },
  { title: 'Ranked Push stream #128 — бүтэн бичлэг', category: 'VOD', ytId: 'sample-04', duration: 14_220, views: 8840, ago: 7 },
  { title: 'Хамгийн инээдтэй мөчүүд — 11 сар', category: 'HIGHLIGHT', ytId: 'sample-05', duration: 612, views: 27490, ago: 9 },
  { title: 'Fanny кабелийн дасгал — анхан шат', category: 'GUIDE', ytId: 'sample-06', duration: 1104, views: 15302, ago: 12 },
  { title: 'Savage! Karina 5 kill', category: 'CLIP', ytId: 'sample-07', duration: 41, views: 52110, ago: 14 },
  { title: 'Community tournament — Финал', category: 'VOD', ytId: 'sample-08', duration: 9870, views: 6230, ago: 16 },
  { title: 'Шинэ patch-ийн meta шинжилгээ', category: 'GUIDE', ytId: 'sample-09', duration: 1320, views: 9921, ago: 19 },
  { title: 'Viewer-уудтай custom game', category: 'VOD', ytId: 'sample-10', duration: 11_400, views: 4410, ago: 21 },
  { title: 'Lancelot montage vol.3', category: 'HIGHLIGHT', ytId: 'sample-11', duration: 245, views: 38800, ago: 25 },
  { title: 'Rage quit хийх шахсан тоглолт 😅', category: 'CLIP', ytId: 'sample-12', duration: 73, views: 21987, ago: 28 },
];

const VIEWERS = [
  ['bataa_mlbb', 4820],
  ['nomin.gg', 4310],
  ['temuujin_99', 3975],
  ['saraa.plays', 3550],
  ['khulan_ling', 3120],
  ['ganzo', 2890],
  ['enkhjin', 2475],
  ['tuguldur', 2210],
  ['anu_mage', 1980],
  ['munkh.fanny', 1720],
  ['zolboo', 1410],
  ['oyunaa', 1205],
  ['erdene_tank', 980],
  ['bilguun', 760],
  ['naraa', 540],
] as const;

async function main(): Promise<void> {
  // --- Streamer & owner -----------------------------------------------------
  const streamer = await prisma.streamer.upsert({
    where: { slug: 'saftaz' },
    update: {},
    create: {
      slug: 'saftaz',
      displayName: 'Saftaz',
      bio:
        'Монголын Mobile Legends: Bang Bang стример. Өдөр бүр ranked push, viewer-уудтай custom game, ' +
        'guide болон community tournament. Нэгдээрэй — хамтдаа Mythic Glory хүрцгээе!',
      avatarUrl: 'https://placehold.co/400x400/7654D9/FFFFFF/png?text=SAFTAZ',
      bannerUrl: 'https://placehold.co/1920x600/0B0B12/7654D9/png?text=SAFTAZ',
    },
  });

  const owner = await prisma.user.upsert({
    where: { email: 'admin@saftaz.mn' },
    update: { role: Role.ADMIN, onboarded: true },
    create: { email: 'admin@saftaz.mn', username: 'saftaz', role: Role.ADMIN, onboarded: true, termsAcceptedAt: new Date() },
  });
  await prisma.streamerMember.upsert({
    where: { userId_streamerId: { userId: owner.id, streamerId: streamer.id } },
    update: {},
    create: { userId: owner.id, streamerId: streamer.id, role: StreamerMemberRole.OWNER },
  });

  const editor = await prisma.user.upsert({
    where: { email: 'streamer@saftaz.mn' },
    update: { role: Role.STREAMER, onboarded: true },
    create: { email: 'streamer@saftaz.mn', username: 'saftaz_team', role: Role.STREAMER, onboarded: true, termsAcceptedAt: new Date() },
  });
  await prisma.streamerMember.upsert({
    where: { userId_streamerId: { userId: editor.id, streamerId: streamer.id } },
    update: {},
    create: { userId: editor.id, streamerId: streamer.id, role: StreamerMemberRole.EDITOR },
  });

  for (const [i, s] of SOCIALS.entries()) {
    await prisma.streamerSocial.upsert({
      where: { streamerId_platform: { streamerId: streamer.id, platform: s.platform } },
      update: { url: s.url, handle: s.handle, sortOrder: i },
      create: { streamerId: streamer.id, ...s, sortOrder: i },
    });
  }

  // --- Games ----------------------------------------------------------------
  const mlbb = await prisma.game.upsert({
    where: { slug: 'mlbb' },
    update: {},
    create: { name: 'Mobile Legends: Bang Bang', slug: 'mlbb', coverUrl: 'https://placehold.co/600x800/171722/38D9A9/png?text=MLBB' },
  });
  const pubgm = await prisma.game.upsert({
    where: { slug: 'pubg-mobile' },
    update: {},
    create: { name: 'PUBG Mobile', slug: 'pubg-mobile', coverUrl: 'https://placehold.co/600x800/171722/7654D9/png?text=PUBG+M' },
  });
  const topHeroes = [
    { name: 'Ling', matches: 812, winRate: 71.2 },
    { name: 'Fanny', matches: 644, winRate: 66.8 },
    { name: 'Lancelot', matches: 402, winRate: 63.5 },
    { name: 'Hayabusa', matches: 377, winRate: 64.1 },
  ];
  await prisma.gameStat.upsert({
    where: { streamerId_gameId: { streamerId: streamer.id, gameId: mlbb.id } },
    update: { topHeroes },
    create: { streamerId: streamer.id, gameId: mlbb.id, rank: 'Mythical Glory', winRate: 64.3, mainRole: 'Jungle / Assassin', matches: 4210, topHeroes },
  });
  await prisma.gameStat.upsert({
    where: { streamerId_gameId: { streamerId: streamer.id, gameId: pubgm.id } },
    update: {},
    create: { streamerId: streamer.id, gameId: pubgm.id, rank: 'Ace', winRate: 18.5, mainRole: 'Fragger', matches: 860 },
  });

  // --- Videos ---------------------------------------------------------------
  for (const v of VIDEOS) {
    // Sample URLs: replace with the channel's real videos (or add them from the Admin panel).
    const videoUrl = `https://www.youtube.com/watch?v=${v.ytId}`;
    await prisma.video.upsert({
      where: { streamerId_videoUrl: { streamerId: streamer.id, videoUrl } },
      update: {},
      create: {
        streamerId: streamer.id,
        title: v.title,
        description: `${v.title} — SAFTAZ сувгаас.`,
        videoUrl,
        thumbnailUrl: `https://placehold.co/1280x720/171722/7654D9/png?text=${encodeURIComponent(v.category)}`,
        platform: 'youtube',
        category: v.category,
        durationSec: v.duration,
        viewCount: v.views,
        publishedAt: daysAgo(v.ago),
      },
    });
  }

  // --- Streams (history + schedule) ----------------------------------------
  const streams = [
    { externalId: 'seed-yt-1', platform: 'youtube' as const, title: 'Mobile Legends Ranked — Mythic push', status: StreamStatus.OFFLINE, startedAt: daysAgo(1), endedAt: new Date(daysAgo(1).getTime() + 4 * 3600_000), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
    { externalId: 'seed-kick-1', platform: 'kick' as const, title: 'Kick дээр ranked — шөнийн stream', status: StreamStatus.OFFLINE, startedAt: daysAgo(2), endedAt: new Date(daysAgo(2).getTime() + 3.5 * 3600_000), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
    { externalId: 'seed-tw-1', platform: 'twitch' as const, title: 'Viewer-уудтай custom game 🎮', status: StreamStatus.OFFLINE, startedAt: daysAgo(3), endedAt: new Date(daysAgo(3).getTime() + 3 * 3600_000), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
    { externalId: 'seed-yt-2', platform: 'youtube' as const, title: 'Шинэ hero туршиж үзье', status: StreamStatus.OFFLINE, startedAt: daysAgo(5), endedAt: new Date(daysAgo(5).getTime() + 2.5 * 3600_000), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
    { externalId: 'seed-yt-sched-1', platform: 'youtube' as const, title: 'Ranked Push stream #129', status: StreamStatus.SCHEDULED, scheduledAt: new Date(daysFromNow(1).setUTCHours(12, 0, 0, 0)), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
    { externalId: 'seed-tw-sched-1', platform: 'twitch' as const, title: 'Community Tournament — Хэсгийн шат', status: StreamStatus.SCHEDULED, scheduledAt: new Date(daysFromNow(4).setUTCHours(11, 0, 0, 0)), viewerCount: 0, gameName: 'Mobile Legends: Bang Bang' },
  ];
  for (const s of streams) {
    await prisma.stream.upsert({
      where: { platform_externalId: { platform: s.platform, externalId: s.externalId } },
      update: {},
      create: { streamerId: streamer.id, ...s },
    });
  }

  // --- Viewers & points -----------------------------------------------------
  const viewerIds: string[] = [];
  for (const [username, balance] of VIEWERS) {
    const user = await prisma.user.upsert({
      where: { email: `${username.replace(/[^a-z0-9]/gi, '')}@example.mn` },
      update: {},
      create: {
        email: `${username.replace(/[^a-z0-9]/gi, '')}@example.mn`,
        username,
        role: Role.VIEWER,
        onboarded: true,
        termsAcceptedAt: new Date(),
        avatarUrl: `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(username)}`,
        createdAt: daysAgo(Math.floor(Math.random() * 25) + 1),
      },
    });
    viewerIds.push(user.id);
    const existing = await prisma.point.findUnique({
      where: { userId_streamerId: { userId: user.id, streamerId: streamer.id } },
    });
    if (!existing) {
      await prisma.$transaction(async (tx) => {
        await tx.point.create({ data: { userId: user.id, streamerId: streamer.id, balance } });
        const parts = [
          { amount: 100, reason: 'Welcome bonus', ago: 20 },
          { amount: Math.round((balance - 100) * 0.6), reason: 'Stream watch time', ago: 10 },
          { amount: balance - 100 - Math.round((balance - 100) * 0.6), reason: 'Community event', ago: 3 },
        ];
        for (const p of parts) {
          await tx.pointTransaction.create({
            data: { userId: user.id, streamerId: streamer.id, amount: p.amount, reason: p.reason, refType: 'seed', createdAt: daysAgo(p.ago) },
          });
        }
      });
    }
  }

  // --- Giveaways --------------------------------------------------------------
  const openTitle = '1000 Diamond Giveaway 💎';
  let open = await prisma.giveaway.findFirst({ where: { streamerId: streamer.id, title: openTitle } });
  if (!open) {
    open = await prisma.giveaway.create({
      data: {
        streamerId: streamer.id,
        title: openTitle,
        description: 'Community-гийн гишүүдэд зориулсан 1000 diamond. 50 оноогоор оролцоорой!',
        prize: '1000 MLBB Diamonds',
        imageUrl: 'https://placehold.co/1200x630/7654D9/FFFFFF/png?text=1000+Diamonds',
        status: GiveawayStatus.OPEN,
        costPoints: 50,
        winnerCount: 2,
        startsAt: daysAgo(2),
        endsAt: daysFromNow(5),
      },
    });
    for (const userId of viewerIds.slice(0, 8)) {
      await prisma.giveawayEntry.create({ data: { giveawayId: open.id, userId } });
    }
  }

  const drawnTitle = 'Starlight Pass Giveaway ⭐';
  let drawn = await prisma.giveaway.findFirst({ where: { streamerId: streamer.id, title: drawnTitle } });
  if (!drawn) {
    drawn = await prisma.giveaway.create({
      data: {
        streamerId: streamer.id,
        title: drawnTitle,
        description: '11 сарын Starlight Pass — 3 азтанд.',
        prize: 'Starlight Membership',
        imageUrl: 'https://placehold.co/1200x630/38D9A9/0B0B12/png?text=Starlight',
        status: GiveawayStatus.DRAWN,
        costPoints: 0,
        winnerCount: 3,
        startsAt: daysAgo(20),
        endsAt: daysAgo(10),
        drawnAt: daysAgo(10),
        drawnById: owner.id,
      },
    });
    for (const [i, userId] of viewerIds.slice(2, 14).entries()) {
      const isWinner = i === 1 || i === 4 || i === 9;
      await prisma.giveawayEntry.create({
        data: { giveawayId: drawn.id, userId, isWinner, wonAt: isWinner ? daysAgo(10) : null },
      });
    }
  }

  const draftTitle = 'Skin Giveaway (тун удахгүй)';
  if (!(await prisma.giveaway.findFirst({ where: { streamerId: streamer.id, title: draftTitle } }))) {
    await prisma.giveaway.create({
      data: { streamerId: streamer.id, title: draftTitle, prize: 'Epic skin', status: GiveawayStatus.DRAFT, winnerCount: 1 },
    });
  }

  // --- Events -----------------------------------------------------------------
  const events = [
    { title: 'SAFTAZ Community Tournament', description: '5v5 багийн тэмцээн. Шагналын сан 500,000₮.', startAt: daysFromNow(4), endAt: daysFromNow(5), location: 'Online — Discord' },
    { title: 'Viewer Custom Night', description: 'Viewer-уудтай хамт custom game тоглох орой.', startAt: daysFromNow(2), endAt: null, location: 'YouTube LIVE' },
    { title: 'Meet & Greet — Улаанбаатар', description: 'Фенүүдтэйгээ уулзах арга хэмжээ.', startAt: daysFromNow(18), endAt: daysFromNow(18.2), location: 'Улаанбаатар, Gaming Arena' },
    { title: 'Ranked Marathon 12 цаг', description: '12 цагийн ranked push stream.', startAt: daysAgo(6), endAt: daysAgo(5.5), location: 'YouTube LIVE' },
  ];
  for (const e of events) {
    if (!(await prisma.event.findFirst({ where: { streamerId: streamer.id, title: e.title } }))) {
      await prisma.event.create({ data: { streamerId: streamer.id, ...e } });
    }
  }

  // --- Daily check-ins & watch points (phase 2) -------------------------------
  // A few viewers checked in yesterday and the day before (streak 2) and watched
  // yesterday's stream. Re-running adds nothing: rows are keyed by user + day.
  const today = ubDay(new Date());
  for (const userId of viewerIds.slice(0, 3)) {
    for (const [offset, streak] of [[-2, 1], [-1, 2]] as const) {
      const day = dayToDate(addDays(today, offset));
      const exists = await prisma.dailyCheckin.findUnique({
        where: { userId_streamerId_day: { userId, streamerId: streamer.id, day } },
      });
      if (exists) continue;
      const reward = checkinReward(streak);
      await prisma.$transaction(async (tx) => {
        const row = await tx.dailyCheckin.create({
          data: { userId, streamerId: streamer.id, day, streak, reward, createdAt: new Date(day.getTime() + 3600_000) },
        });
        await tx.point.update({
          where: { userId_streamerId: { userId, streamerId: streamer.id } },
          data: { balance: { increment: reward } },
        });
        await tx.pointTransaction.create({
          data: {
            userId,
            streamerId: streamer.id,
            amount: reward,
            reason: 'daily_checkin',
            refType: 'daily_checkin',
            refId: row.id,
            createdAt: row.createdAt,
          },
        });
      });
    }
  }
  const yesterday = dayToDate(addDays(today, -1));
  for (const [i, userId] of viewerIds.slice(0, 5).entries()) {
    const exists = await prisma.watchSession.findUnique({
      where: { userId_streamerId: { userId, streamerId: streamer.id } },
    });
    if (exists) continue;
    const minutes = 180 - i * 30;
    const at = new Date(yesterday.getTime() + 13 * 3600_000);
    await prisma.$transaction(async (tx) => {
      await tx.point.update({
        where: { userId_streamerId: { userId, streamerId: streamer.id } },
        data: { balance: { increment: minutes } },
      });
      const txRow = await tx.pointTransaction.create({
        data: { userId, streamerId: streamer.id, amount: minutes, reason: 'watch_live', refType: 'watch_live', createdAt: at },
      });
      await tx.watchSession.create({
        data: {
          userId,
          streamerId: streamer.id,
          day: yesterday,
          todayTotal: minutes,
          lastHeartbeatAt: new Date(at.getTime() + minutes * 60_000),
          transactionId: txRow.id,
        },
      });
    });
  }

  // --- Notifications ----------------------------------------------------------
  if (!(await prisma.notification.findFirst({ where: { userId: viewerIds[0] } }))) {
    await prisma.notification.createMany({
      data: [
        { userId: viewerIds[0], title: 'Шинэ giveaway нээгдлээ!', body: openTitle },
        { userId: viewerIds[0], title: 'Saftaz LIVE эхэллээ', body: 'Mobile Legends Ranked', isRead: true },
      ],
    });
  }

  const heroes = await seedHeroes(prisma);
  console.log(`Seeded streamer "${streamer.slug}" with ${VIDEOS.length} videos, ${VIEWERS.length} viewers, ${heroes} MLBB heroes.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
