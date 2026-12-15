-- Alternate addresses are sign-in names for one existing company account.
CREATE TABLE login_aliases (
 email TEXT PRIMARY KEY COLLATE NOCASE,
 user_id TEXT NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES users(id)
);
CREATE INDEX login_alias_user ON login_aliases(user_id);
CREATE TRIGGER login_alias_insert BEFORE INSERT ON login_aliases BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM users WHERE email=NEW.email COLLATE NOCASE) THEN RAISE(ABORT,'Login email already in use') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND is_owner=1) THEN RAISE(ABORT,'Website owner aliases are not supported') END;
END;
CREATE TRIGGER login_alias_update BEFORE UPDATE OF email,user_id ON login_aliases BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM users WHERE email=NEW.email COLLATE NOCASE) THEN RAISE(ABORT,'Login email already in use') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND is_owner=1) THEN RAISE(ABORT,'Website owner aliases are not supported') END;
END;
CREATE TRIGGER user_email_insert BEFORE INSERT ON users WHEN EXISTS(SELECT 1 FROM login_aliases WHERE email=NEW.email COLLATE NOCASE) BEGIN
 SELECT RAISE(ABORT,'Login email already in use');
END;
CREATE TRIGGER user_email_update BEFORE UPDATE OF email ON users WHEN EXISTS(SELECT 1 FROM login_aliases WHERE email=NEW.email COLLATE NOCASE) BEGIN
 SELECT RAISE(ABORT,'Login email already in use');
END;
