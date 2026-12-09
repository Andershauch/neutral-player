-- AlterTable
ALTER TABLE "Embed" ADD COLUMN     "isInternal" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Variant" ADD COLUMN     "muxSignedPlaybackId" TEXT;

