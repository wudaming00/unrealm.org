CREATE TABLE members(
 id TEXT PRIMARY KEY, alias TEXT NOT NULL, joined INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','limited'))
);
--> statement-breakpoint
CREATE TABLE suggestions(
 id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id),
 kind TEXT NOT NULL CHECK(kind IN ('add','revise')), subject TEXT NOT NULL, version TEXT,
 note TEXT NOT NULL, created INTEGER NOT NULL, dedupe TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
 decision TEXT, reviewed INTEGER, UNIQUE(member,dedupe)
);
--> statement-breakpoint
CREATE INDEX contributions_by_member ON suggestions(member,created);
--> statement-breakpoint
CREATE INDEX submissions_by_state ON suggestions(state,created);
--> statement-breakpoint
CREATE TABLE moderation(
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, operation TEXT NOT NULL, target TEXT NOT NULL, ts INTEGER NOT NULL
);
