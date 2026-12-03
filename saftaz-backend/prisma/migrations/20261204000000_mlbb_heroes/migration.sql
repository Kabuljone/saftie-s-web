-- CreateTable
CREATE TABLE "mlbb_heroes" (
    "id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon_url" TEXT,
    "roles" TEXT[],
    "lanes" TEXT[],
    "strong" INTEGER[],
    "weak" INTEGER[],
    "assist" INTEGER[],
    "tips" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mlbb_heroes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mlbb_heroes_slug_key" ON "mlbb_heroes"("slug");

