-- Build: page build state, funnels, version history and visitor ids for page analytics.
ALTER TABLE pages ADD COLUMN funnel_id TEXT;
ALTER TABLE pages ADD COLUMN step INTEGER;
ALTER TABLE pages ADD COLUMN template TEXT;
ALTER TABLE pages ADD COLUMN prompt TEXT;
ALTER TABLE pages ADD COLUMN progress TEXT;      -- JSON {steps:[{role,label,status,detail}], busy}
ALTER TABLE pages ADD COLUMN error TEXT;
ALTER TABLE pages ADD COLUMN published_at TEXT;
CREATE INDEX pages_brand ON pages(brand_id, created_at);

CREATE TABLE funnels (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  product_id TEXT,
  name TEXT NOT NULL,
  template TEXT,            -- funnel template id
  steps TEXT,               -- JSON array of page kinds, in order
  created_at TEXT NOT NULL
);

CREATE TABLE page_versions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  html TEXT NOT NULL,
  note TEXT,                -- "Built by Builder", "Edit: change the headline…", "Restored …"
  created_at TEXT NOT NULL
);
CREATE INDEX page_versions_page ON page_versions(page_id, created_at);

ALTER TABLE page_events ADD COLUMN visitor TEXT;
CREATE INDEX page_events_page ON page_events(page_id, at);
