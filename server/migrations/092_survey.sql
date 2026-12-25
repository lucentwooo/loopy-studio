-- Post-purchase "How did you hear about us?" answers: from the built-in survey page or imported survey exports.
CREATE TABLE IF NOT EXISTS survey_answers (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL,
  product_id TEXT,
  answer TEXT NOT NULL,
  other_text TEXT,
  order_id TEXT,
  source TEXT NOT NULL DEFAULT 'survey',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_survey_brand ON survey_answers (brand_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_survey_order ON survey_answers (brand_id, order_id) WHERE order_id IS NOT NULL;
