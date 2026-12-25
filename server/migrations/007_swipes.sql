-- Swipes: boards, import status, seed keys. Products: shared flag and cached review insights.
CREATE TABLE swipe_boards (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE swipe_board_items (
  board_id TEXT NOT NULL REFERENCES swipe_boards(id) ON DELETE CASCADE,
  swipe_id TEXT NOT NULL REFERENCES swipes(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL,
  PRIMARY KEY (board_id, swipe_id)
);
ALTER TABLE swipes ADD COLUMN source_key TEXT;   -- stable key for imports/seeds (e.g. research creative id)
ALTER TABLE swipes ADD COLUMN status TEXT NOT NULL DEFAULT 'ready'; -- importing | ready | failed
ALTER TABLE swipes ADD COLUMN error TEXT;
CREATE INDEX swipes_scope ON swipes(brand_id, kind, created_at);
CREATE INDEX swipes_source_key ON swipes(source_key);

ALTER TABLE products ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN review_insights TEXT; -- JSON {repeat:{themes,at,n}, complain:{themes,at,n}}
