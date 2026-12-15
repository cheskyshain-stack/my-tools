-- First-time passwords activate only after the approved inbox verifies its code.
CREATE TABLE login_registrations (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 token_hash TEXT NOT NULL UNIQUE,
 code_hash TEXT,
 password_hash TEXT,
 password_salt TEXT,
 password_rev INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','cancelled')),
 expires_at INTEGER NOT NULL,
 created_at TEXT NOT NULL,
 verified_at TEXT
);
CREATE INDEX registration_user ON login_registrations(user_id,status);
CREATE INDEX registration_expiration ON login_registrations(expires_at);
