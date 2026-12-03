-- AlterEnum
ALTER TYPE "SocialPlatform" ADD VALUE 'kick';

-- AlterEnum
ALTER TYPE "StreamPlatform" ADD VALUE 'kick';

-- AlterEnum
ALTER TYPE "VideoPlatform" ADD VALUE 'kick';

-- AlterTable
ALTER TABLE "game_stats" ADD COLUMN     "top_heroes" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "streamers" ADD COLUMN     "kick_slug" VARCHAR(64),
ADD COLUMN     "youtube_handle" VARCHAR(64);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deleted_at" TIMESTAMPTZ(6),
ADD COLUMN     "onboarded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "terms_accepted_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "videos" ADD COLUMN     "edited_by_admin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "external_id" VARCHAR(64);

-- CreateTable
CREATE TABLE "streamer_stats" (
    "id" UUID NOT NULL,
    "streamer_id" UUID NOT NULL,
    "youtube_subscribers" INTEGER,
    "youtube_views" BIGINT,
    "youtube_videos" INTEGER,
    "kick_followers" INTEGER,
    "synced_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "streamer_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "streamer_stats_streamer_id_key" ON "streamer_stats"("streamer_id");

-- CreateIndex
CREATE UNIQUE INDEX "videos_streamer_id_platform_external_id_key" ON "videos"("streamer_id", "platform", "external_id");

-- AddForeignKey
ALTER TABLE "streamer_stats" ADD CONSTRAINT "streamer_stats_streamer_id_fkey" FOREIGN KEY ("streamer_id") REFERENCES "streamers"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written additions
-- ---------------------------------------------------------------------------

-- Accounts that existed before onboarding was introduced are treated as onboarded.
UPDATE "users" SET "onboarded" = true;

-- Usernames are unique case-insensitively ("Bataa" and "bataa" cannot both exist).
CREATE UNIQUE INDEX "users_username_lower_key" ON "users" (lower("username"));

-- Link manually added YouTube videos to their video id so the RSS importer
-- recognises them instead of creating duplicates. They count as admin-edited.
UPDATE "videos"
SET "external_id" = substring("video_url" from '(?:[?&]v=|youtu\.be/|/shorts/|/live/|/embed/)([A-Za-z0-9_-]{11})'),
    "edited_by_admin" = true
WHERE "platform" = 'youtube'
  AND "external_id" IS NULL
  AND substring("video_url" from '(?:[?&]v=|youtu\.be/|/shorts/|/live/|/embed/)([A-Za-z0-9_-]{11})') IS NOT NULL;
