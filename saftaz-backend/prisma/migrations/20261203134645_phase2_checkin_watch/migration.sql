-- CreateTable
CREATE TABLE "daily_checkins" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "streamer_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "streak" INTEGER NOT NULL,
    "reward" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "daily_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watch_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "streamer_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "today_total" INTEGER NOT NULL DEFAULT 0,
    "last_heartbeat_at" TIMESTAMPTZ(6),
    "transaction_id" UUID,
    "last_stream_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "watch_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daily_checkins_streamer_id_day_idx" ON "daily_checkins"("streamer_id", "day");

-- CreateIndex
CREATE UNIQUE INDEX "daily_checkins_user_id_streamer_id_day_key" ON "daily_checkins"("user_id", "streamer_id", "day");

-- CreateIndex
CREATE INDEX "watch_sessions_streamer_id_idx" ON "watch_sessions"("streamer_id");

-- CreateIndex
CREATE UNIQUE INDEX "watch_sessions_user_id_streamer_id_key" ON "watch_sessions"("user_id", "streamer_id");

-- AddForeignKey
ALTER TABLE "daily_checkins" ADD CONSTRAINT "daily_checkins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_checkins" ADD CONSTRAINT "daily_checkins_streamer_id_fkey" FOREIGN KEY ("streamer_id") REFERENCES "streamers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_sessions" ADD CONSTRAINT "watch_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_sessions" ADD CONSTRAINT "watch_sessions_streamer_id_fkey" FOREIGN KEY ("streamer_id") REFERENCES "streamers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
