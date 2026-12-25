-- Director projects: a shot plan, its render state and the final assembled asset.
CREATE TABLE director_projects (
  id TEXT PRIMARY KEY,
  brand_id TEXT,
  title TEXT NOT NULL,
  input TEXT,              -- JSON: prompt, product_id, references, trace/clone, format, style, era, modifiers, aspect_ratio, resolution, model
  plan TEXT,               -- JSON: {title, summary, script[], voice{}, shots[{n,duration,description,prompt,kit_refs,shows_product,on_screen_text,job_id,asset_id,status}], captions}
  status TEXT NOT NULL DEFAULT 'planned', -- planning | planned | rendering | assembling | done | failed
  error TEXT,
  final_asset_id TEXT,
  saved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX director_projects_brand ON director_projects(brand_id, created_at);
