-- Operational messages contain no passwords, tokens, request bodies or SQL.
CREATE TABLE diagnostics (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 company_id TEXT REFERENCES companies(id), actor_id TEXT REFERENCES users(id),
 route TEXT NOT NULL, status INTEGER NOT NULL, message TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE INDEX diagnostics_company ON diagnostics(company_id,id);
