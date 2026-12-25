-- Ops module: schedule targets, run bookkeeping, local API keys, connector requests.
ALTER TABLE schedules ADD COLUMN destination TEXT NOT NULL DEFAULT 'new_chat'; -- new_chat | one_chat
ALTER TABLE schedules ADD COLUMN chat_id TEXT;        -- reused chat when destination = one_chat
ALTER TABLE schedules ADD COLUMN project_id TEXT;     -- project for new chats
ALTER TABLE schedules ADD COLUMN files TEXT;          -- JSON array of asset ids attached to each run
ALTER TABLE schedules ADD COLUMN frequency TEXT;      -- JSON {freq, hour, minute, weekday, monthday} as picked in the UI
ALTER TABLE schedules ADD COLUMN updated_at TEXT;

ALTER TABLE schedule_runs ADD COLUMN run_id TEXT;
ALTER TABLE schedule_runs ADD COLUMN trigger TEXT;    -- schedule | manual
ALTER TABLE schedule_runs ADD COLUMN error TEXT;
ALTER TABLE schedule_runs ADD COLUMN finished_at TEXT;
CREATE INDEX schedule_runs_created ON schedule_runs(created_at);

CREATE TABLE api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL,     -- first characters, shown in the list
  hash TEXT NOT NULL UNIQUE, -- sha256 of the full key
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE TABLE connector_requests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX performance_brand_date ON performance(brand_id, date);
