CREATE TABLE IF NOT EXISTS team_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'agent',
  active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS prospects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place_id TEXT UNIQUE,
  business_name TEXT NOT NULL,
  niche TEXT,
  city TEXT,
  address TEXT,
  phone TEXT,
  website TEXT,
  email TEXT,
  email_source TEXT,
  rating REAL,
  review_count INTEGER,
  neglect_score INTEGER DEFAULT 0,
  neglect_reasons TEXT,
  has_schema_org INTEGER DEFAULT 0,
  screenshot_key TEXT,
  email_subject TEXT,
  email_body TEXT,
  status TEXT DEFAULT 'to_review', -- to_review, sent, converted, ignored
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME
);
