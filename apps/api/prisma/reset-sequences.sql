-- Reset auto-increment sequences to match current max(id) values.
-- Safe to run multiple times.

BEGIN;

SELECT setval(
  pg_get_serial_sequence('"ExerciseClass"', 'id'),
  COALESCE(MAX(id), 1),
  MAX(id) IS NOT NULL
)
FROM "ExerciseClass";

SELECT setval(
  pg_get_serial_sequence('"Tag"', 'id'),
  COALESCE(MAX(id), 1),
  MAX(id) IS NOT NULL
)
FROM "Tag";

SELECT setval(
  pg_get_serial_sequence('"Song"', 'id'),
  COALESCE(MAX(id), 1),
  MAX(id) IS NOT NULL
)
FROM "Song";

SELECT setval(
  pg_get_serial_sequence('"Playlist"', 'id'),
  COALESCE(MAX(id), 1),
  MAX(id) IS NOT NULL
)
FROM "Playlist";

COMMIT;
