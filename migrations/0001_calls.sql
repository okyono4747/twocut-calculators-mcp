-- Count-only usage table: one row per UTC day, tool and channel. No inputs, results, IP or user agent.
CREATE TABLE IF NOT EXISTS calls (
  day TEXT NOT NULL,        -- UTC date, YYYY-MM-DD
  tool TEXT NOT NULL,       -- a known tool name (unknown names are never written)
  transport TEXT NOT NULL,  -- 'mcp' or 'api'
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, tool, transport)
);
