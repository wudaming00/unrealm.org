CREATE TABLE studio_orders(
 id TEXT PRIMARY KEY,member TEXT NOT NULL REFERENCES members(id),kind TEXT NOT NULL CHECK(kind IN ('add','revise')),
 subject TEXT NOT NULL,note TEXT NOT NULL,source_hash TEXT,parent_id TEXT REFERENCES studio_orders(id),brief TEXT NOT NULL,texture_key TEXT,texture_hash TEXT,dedupe TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','building','private','declined','appealed','accepted','failed')),
 created INTEGER NOT NULL,updated INTEGER NOT NULL,lease TEXT,expires INTEGER,
 object_key TEXT,display_hash TEXT,tracks TEXT,checks TEXT,decision TEXT,appeal TEXT,
 reviewed_by TEXT,decision_time INTEGER,seen INTEGER NOT NULL DEFAULT 0,
 UNIQUE(member,dedupe)
);
--> statement-breakpoint
CREATE INDEX studio_queue ON studio_orders(state,created);
--> statement-breakpoint
CREATE INDEX studio_owned ON studio_orders(member,updated);
--> statement-breakpoint
CREATE TABLE accepted_assets(
 id TEXT PRIMARY KEY REFERENCES studio_orders(id),subject TEXT NOT NULL,
 display_hash TEXT NOT NULL UNIQUE,source_hash TEXT,object_key TEXT NOT NULL,
 accepted INTEGER NOT NULL,actor TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE studio_events(
 id INTEGER PRIMARY KEY,order_id TEXT NOT NULL REFERENCES studio_orders(id),event TEXT NOT NULL,ts INTEGER NOT NULL,
 UNIQUE(order_id,event)
);
--> statement-breakpoint
CREATE TABLE studio_nonces(
 nonce TEXT PRIMARY KEY,ts INTEGER NOT NULL
);
