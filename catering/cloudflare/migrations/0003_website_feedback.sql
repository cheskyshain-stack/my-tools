-- Website feedback is separate from a company's booking and event-note documents.
CREATE TABLE support_tickets (
 sequence INTEGER PRIMARY KEY AUTOINCREMENT,
 id TEXT NOT NULL UNIQUE,
 company_id TEXT NOT NULL REFERENCES companies(id), author_id TEXT NOT NULL REFERENCES users(id),
 request_hash TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('problem','suggestion','question','other')),
 subject TEXT NOT NULL, message TEXT NOT NULL, page TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','planned','resolved')),
 unread_by_admin INTEGER NOT NULL DEFAULT 1 CHECK(unread_by_admin IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX support_company ON support_tickets(company_id,sequence);
CREATE INDEX support_unread ON support_tickets(unread_by_admin,sequence);
CREATE TABLE support_replies (
 sequence INTEGER PRIMARY KEY AUTOINCREMENT,
 id TEXT NOT NULL UNIQUE, ticket_id TEXT NOT NULL REFERENCES support_tickets(id),
 author_id TEXT NOT NULL REFERENCES users(id), author_role TEXT NOT NULL CHECK(author_role IN ('admin','company')),
 message TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX support_reply_ticket ON support_replies(ticket_id,sequence);
