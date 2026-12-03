/**
 * Production seed for SAFTAZ.MN (`npm run seed:prod`). Idempotent.
 *
 * Creates only what a fresh production database needs:
 *   - the streamer `saftaz` (display name; bio left empty for the admin to write)
 *   - its YouTube / Kick channels (from env, defaults = the real channels) and social links
 *   - the games (MLBB, PUBG Mobile, Honor of Kings) with empty stats rows for MLBB
 * No demo viewers, videos, giveaways, events or streams. Videos arrive through the YouTube
 * importer; admins become ADMIN by signing in with an e-mail listed in ADMIN_EMAILS.
 * Existing values are never overwritten, so it is safe to re-run after the admin edited things.
 */
import { PrismaClient, SocialPlatform } from '@prisma/client';
import { seedHeroes } from './seed-heroes';

const prisma = new PrismaClient();

const env = (key: string, fallback: string | null): string | null => {
  const v = process.env[key];
  return v !== undefined && v.trim() !== '' ? v.trim() : fallback;
};

const SLUG = env('DEFAULT_STREAMER_SLUG', 'saftaz')!.toLowerCase();
const YOUTUBE_CHANNEL_ID = env('YOUTUBE_CHANNEL_ID', 'UCq893wRYZjtutVgpcAN0EKg');
const YOUTUBE_HANDLE = env('YOUTUBE_HANDLE', null);
const KICK_SLUG = env('KICK_CHANNEL_SLUG', 'saftaz')?.toLowerCase() ?? null;

const GAMES = [
  { slug: 'mlbb', name: 'Mobile Legends: Bang Bang' },
  { slug: 'pubg-mobile', name: 'PUBG Mobile' },
  { slug: 'honor-of-kings', name: 'Honor of Kings' },
];

async function main(): Promise<void> {
  const streamer = await prisma.streamer.upsert({
    where: { slug: SLUG },
    update: {},
    create: {
      slug: SLUG,
      displayName: 'Saftaz',
      bio: '',
      youtubeChannelId: YOUTUBE_CHANNEL_ID,
      youtubeHandle: YOUTUBE_HANDLE ? (YOUTUBE_HANDLE.startsWith('@') ? YOUTUBE_HANDLE : `@${YOUTUBE_HANDLE}`) : null,
      kickSlug: KICK_SLUG,
    },
  });

  // Fill channels only where still empty (the admin panel is the source of truth afterwards).
  const channelData: { youtubeChannelId?: string; youtubeHandle?: string; kickSlug?: string } = {};
  if (!streamer.youtubeChannelId && YOUTUBE_CHANNEL_ID) channelData.youtubeChannelId = YOUTUBE_CHANNEL_ID;
  if (!streamer.kickSlug && KICK_SLUG) channelData.kickSlug = KICK_SLUG;
  if (Object.keys(channelData).length) await prisma.streamer.update({ where: { id: streamer.id }, data: channelData });
  const linked = await prisma.streamer.findUniqueOrThrow({ where: { id: streamer.id } });

  const socials: { platform: SocialPlatform; url: string; handle: string }[] = [];
  if (linked.youtubeChannelId) {
    socials.push({
      platform: 'youtube',
      url: linked.youtubeHandle
        ? `https://www.youtube.com/${linked.youtubeHandle}`
        : `https://www.youtube.com/channel/${linked.youtubeChannelId}`,
      handle: linked.youtubeHandle ?? 'Saftaz',
    });
  }
  if (linked.kickSlug) socials.push({ platform: 'kick', url: `https://kick.com/${linked.kickSlug}`, handle: linked.kickSlug });
  for (const [i, s] of socials.entries()) {
    // create-only: links the admin edited later are kept.
    await prisma.streamerSocial.upsert({
      where: { streamerId_platform: { streamerId: streamer.id, platform: s.platform } },
      update: {},
      create: { streamerId: streamer.id, ...s, sortOrder: i },
    });
  }

  for (const g of GAMES) {
    await prisma.game.upsert({ where: { slug: g.slug }, update: {}, create: { slug: g.slug, name: g.name } });
  }
  const mlbb = await prisma.game.findUniqueOrThrow({ where: { slug: 'mlbb' } });
  await prisma.gameStat.upsert({
    where: { streamerId_gameId: { streamerId: streamer.id, gameId: mlbb.id } },
    update: {},
    create: { streamerId: streamer.id, gameId: mlbb.id },
  });

  const heroes = await seedHeroes(prisma);
  console.log(
    `Production seed done: streamer "${SLUG}" (YouTube ${linked.youtubeChannelId ?? '—'}, Kick ${linked.kickSlug ?? '—'}), ` +
      `${socials.length} social links, ${GAMES.length} games, ${heroes} MLBB heroes from snapshot. No demo data.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
