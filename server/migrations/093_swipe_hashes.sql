-- Perceptual hash of each ad's first frame, for "N ads using this creative" (see lib/swipe-signals.js).
CREATE TABLE IF NOT EXISTS swipe_hashes (
  swipe_id TEXT PRIMARY KEY,
  hash TEXT NOT NULL
);
