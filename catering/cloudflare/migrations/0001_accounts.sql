-- D1 SQLite schema. D1 is authoritative; Durable Objects serialize API mutations.
PRAGMA foreign_keys = ON;
CREATE TABLE users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 is_owner INTEGER NOT NULL DEFAULT 0 CHECK(is_owner IN (0,1)),
 active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
 password_hash TEXT, password_salt TEXT, password_rev INTEGER NOT NULL DEFAULT 0,
 password_op TEXT, created_at TEXT NOT NULL, verified_at TEXT
);
CREATE UNIQUE INDEX one_platform_owner ON users(is_owner) WHERE is_owner=1;
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 password_rev INTEGER NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('setup','login')),
 expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX session_expiration ON sessions(expires_at);
CREATE TABLE setup_tokens (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 password_rev INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER, claim_id TEXT
);
CREATE INDEX setup_user ON setup_tokens(user_id);
CREATE TABLE bootstrap_guard (id INTEGER PRIMARY KEY CHECK(id=1), user_id TEXT NOT NULL REFERENCES users(id));
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE companies (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 200),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')), created_at TEXT NOT NULL
);
CREATE TABLE members (
 company_id TEXT NOT NULL REFERENCES companies(id), email TEXT NOT NULL COLLATE NOCASE,
 user_id TEXT REFERENCES users(id), role TEXT NOT NULL CHECK(role IN ('admin','staff','viewer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled')), created_at TEXT NOT NULL,
 PRIMARY KEY(company_id,email)
);
CREATE INDEX member_user ON members(user_id);
CREATE TABLE access_requests (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), email TEXT NOT NULL,
 company_name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')),
 company_id TEXT REFERENCES companies(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(user_id,company_name)
);
CREATE TABLE reset_requests (user_id TEXT PRIMARY KEY REFERENCES users(id), requested_at TEXT NOT NULL);
CREATE TABLE documents (
 company_id TEXT PRIMARY KEY REFERENCES companies(id), revision INTEGER NOT NULL DEFAULT 0,
 has_data INTEGER NOT NULL DEFAULT 0, last_operation TEXT, updated_at TEXT NOT NULL, updated_by TEXT REFERENCES users(id)
);
-- A company can exceed D1's 2 MB row limit. Store UTF-8 safe pieces, committed together.
CREATE TABLE document_chunks (
 company_id TEXT NOT NULL REFERENCES companies(id), revision INTEGER NOT NULL, n INTEGER NOT NULL,
 part TEXT NOT NULL, PRIMARY KEY(company_id,revision,n)
);
CREATE TABLE commits (
 company_id TEXT NOT NULL REFERENCES companies(id), operation_id TEXT NOT NULL,
 revision INTEGER NOT NULL, body_hash TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(company_id,operation_id)
);
CREATE TABLE audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT REFERENCES companies(id), actor_id TEXT REFERENCES users(id),
 action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL,
 operation_id TEXT, UNIQUE(company_id,operation_id)
);
