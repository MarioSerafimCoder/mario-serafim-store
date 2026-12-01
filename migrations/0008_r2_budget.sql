CREATE TABLE r2_budget (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  period TEXT NOT NULL,
  class_a INTEGER NOT NULL DEFAULT 0,
  class_b INTEGER NOT NULL DEFAULT 0,
  upload_count INTEGER NOT NULL DEFAULT 0,
  stored_bytes INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

INSERT INTO r2_budget(id, period, stored_bytes) VALUES (1, strftime('%Y-%m', 'now'), 1048576);

