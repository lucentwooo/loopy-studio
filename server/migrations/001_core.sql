-- Core schema. JSON columns hold text-encoded JSON.
CREATE TABLE brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  website TEXT,
  logo_url TEXT,
  description TEXT,
  voice TEXT,
  audience TEXT,
  colors TEXT,            -- JSON array of hex
  rules TEXT,             -- JSON array of "never say" / compliance rules
  skills_dir TEXT,        -- optional local folder of client skills
  created_at TEXT NOT NULL
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  handle TEXT,            -- @mention handle
  url TEXT,
  description TEXT,
  price TEXT,
  facts TEXT,             -- JSON [{label,value,source}]
  benefits TEXT,          -- JSON array
  variants TEXT,          -- JSON array
  reviews TEXT,           -- JSON [{text,rating,source}]
  hero_asset_id TEXT,
  status TEXT NOT NULL DEFAULT 'ready', -- importing | ready | failed
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  product_id TEXT,
  created_at TEXT NOT NULL
);

-- Every media file (uploads, generated images, videos, audio, page screenshots).
CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  product_id TEXT,
  project_id TEXT,
  kind TEXT NOT NULL,      -- image | video | audio | file
  role TEXT,               -- product | reference | generated | upload | frame | voice | kit
  path TEXT NOT NULL,      -- relative to data/media
  mime TEXT,
  width INTEGER,
  height INTEGER,
  duration REAL,
  title TEXT,
  prompt TEXT,
  meta TEXT,               -- JSON
  saved INTEGER NOT NULL DEFAULT 0,
  job_id TEXT,
  parent_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX assets_brand ON assets(brand_id, kind, created_at);

CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  brand_id TEXT,           -- NULL = applies to every brand
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE chats (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  project_id TEXT,
  title TEXT,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL,      -- user | assistant | tool
  content TEXT,            -- markdown text
  parts TEXT,              -- JSON: tool calls, attachments, artifacts
  run_id TEXT,
  rating INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX messages_chat ON messages(chat_id, created_at);

-- Agent runs survive disconnects; events are replayable by sequence.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  chat_id TEXT,
  kind TEXT NOT NULL,      -- chat | schedule | tool
  status TEXT NOT NULL,    -- queued | running | succeeded | failed | cancelled
  input TEXT,              -- JSON
  output TEXT,             -- JSON
  error TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE TABLE run_events (
  run_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  data TEXT,
  at TEXT NOT NULL,
  PRIMARY KEY (run_id, seq)
);

-- Provider jobs (image/video/audio renders, imports). Polled by the worker.
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  kind TEXT NOT NULL,       -- image | video | tts | import | page | analysis
  provider TEXT,
  model TEXT,
  status TEXT NOT NULL,     -- queued | running | succeeded | failed | cancelled
  input TEXT,               -- JSON
  output TEXT,              -- JSON
  provider_task_id TEXT,
  idempotency_key TEXT UNIQUE,
  est_cost_usd REAL,
  error TEXT,
  batch_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX jobs_status ON jobs(status);

CREATE TABLE usage (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  model TEXT,
  kind TEXT,
  units REAL,
  unit TEXT,
  cost_usd REAL NOT NULL DEFAULT 0,
  job_id TEXT,
  run_id TEXT,
  brand_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX usage_day ON usage(created_at);

CREATE TABLE snippets (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'mine', -- mine | team
  last_used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE schedules (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  cron TEXT NOT NULL,
  timezone TEXT,
  tools TEXT,              -- JSON array of tool ids to allow
  enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  next_run_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE schedule_runs (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  chat_id TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE pages (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  product_id TEXT,
  kind TEXT NOT NULL,       -- advertorial | listicle | product | sales | quiz | custom | clone
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  html TEXT,
  spec TEXT,                -- JSON
  status TEXT NOT NULL DEFAULT 'draft',
  source_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE page_events (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  type TEXT NOT NULL,       -- view | click | answer
  data TEXT,
  at TEXT NOT NULL
);

-- Swipe library: competitor ads, pages, emails.
CREATE TABLE swipes (
  id TEXT PRIMARY KEY,
  brand_id TEXT,            -- workspace brand that saved it (NULL = global library)
  kind TEXT NOT NULL,       -- ad | page | email
  source_brand TEXT,
  platform TEXT,
  format TEXT,              -- image | video | carousel
  headline TEXT,
  body TEXT,
  cta TEXT,
  url TEXT,
  media_asset_id TEXT,
  thumb_asset_id TEXT,
  days_live INTEGER,
  started_at TEXT,
  tags TEXT,                -- JSON object (angle, awareness, hook type, persona…)
  transcript TEXT,
  saved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX swipes_brand ON swipes(source_brand);
CREATE TABLE watched_brands (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  name TEXT NOT NULL,
  url TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE connectors (
  id TEXT PRIMARY KEY,      -- meta | shopify | google-drive | …
  config TEXT,              -- JSON (tokens stored locally)
  status TEXT NOT NULL DEFAULT 'disconnected',
  updated_at TEXT
);

-- Launch drafts and performance rows for the creative strategist.
CREATE TABLE launches (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  name TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'meta',
  spec TEXT,                -- JSON campaign / adsets / ads
  status TEXT NOT NULL DEFAULT 'draft', -- draft | exported | published | failed
  result TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE performance (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  date TEXT,
  ad_name TEXT,
  ad_id TEXT,
  asset_id TEXT,
  spend REAL, impressions REAL, clicks REAL, purchases REAL, revenue REAL,
  thumbstop REAL,
  extra TEXT,
  source TEXT,              -- csv | meta
  created_at TEXT NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
