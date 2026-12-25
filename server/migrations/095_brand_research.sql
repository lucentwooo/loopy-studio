-- One research doc per brand: site pages, catalogue, web searches, synthesised with sources (lib/brand-research.js).
CREATE TABLE IF NOT EXISTS brand_research (
  brand_id TEXT PRIMARY KEY REFERENCES brands(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued', -- queued | running | done | failed
  doc TEXT,                               -- JSON research doc
  progress TEXT,                          -- last progress line while it runs
  error TEXT,
  started_at TEXT,
  updated_at TEXT NOT NULL
);
