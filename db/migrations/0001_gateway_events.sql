CREATE TABLE IF NOT EXISTS gateway_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  route TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  success INTEGER NOT NULL,
  latency_ms INTEGER NOT NULL,
  error_code TEXT
);

CREATE INDEX IF NOT EXISTS idx_gateway_events_created_at
  ON gateway_events(created_at);

CREATE INDEX IF NOT EXISTS idx_gateway_events_route_success
  ON gateway_events(route, success);
