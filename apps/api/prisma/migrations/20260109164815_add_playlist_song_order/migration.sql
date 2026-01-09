-- AlterTable
ALTER TABLE "Playlist" ADD COLUMN     "songIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- Migrate existing data: populate songIds from join table
UPDATE "Playlist" p
SET "songIds" = ARRAY(
  SELECT ps."B"
  FROM "_PlaylistsOnSongs" ps
  WHERE ps."A" = p.id
  ORDER BY ps."B"
)
WHERE p."deletedAt" IS NULL;
