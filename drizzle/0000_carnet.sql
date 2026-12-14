CREATE TABLE carnet_workspaces (
  id TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE carnet_members (
  user_id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES carnet_workspaces(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'partner')),
  UNIQUE (workspace_id, role),
  UNIQUE (workspace_id, user_id)
);
--> statement-breakpoint
CREATE TABLE carnet_invites (
  token_hash TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL UNIQUE REFERENCES carnet_workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE carnet_memories (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('journal', 'albums', 'escapades')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  location TEXT NOT NULL,
  country_code TEXT NOT NULL,
  display_date TEXT NOT NULL,
  reveal_together INTEGER NOT NULL DEFAULT 0 CHECK (reveal_together IN (0, 1)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, author_id) REFERENCES carnet_members(workspace_id, user_id)
);
--> statement-breakpoint
CREATE INDEX carnet_memories_by_date ON carnet_memories(workspace_id, created_at DESC, id);
--> statement-breakpoint
CREATE TABLE carnet_photos (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  memory_id TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL,
  position INTEGER NOT NULL,
  FOREIGN KEY (workspace_id, memory_id) REFERENCES carnet_memories(workspace_id, id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX carnet_photos_by_memory ON carnet_photos(workspace_id, memory_id, position);
--> statement-breakpoint
CREATE TABLE carnet_voices (
  workspace_id TEXT NOT NULL,
  memory_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (workspace_id, memory_id, author_id),
  FOREIGN KEY (workspace_id, memory_id) REFERENCES carnet_memories(workspace_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, author_id) REFERENCES carnet_members(workspace_id, user_id)
);
--> statement-breakpoint
CREATE TABLE carnet_wishes (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  title TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('private', 'shared', 'match')),
  match_option TEXT,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  created_at INTEGER NOT NULL,
  CHECK ((visibility = 'match' AND match_option IS NOT NULL) OR
         (visibility <> 'match' AND match_option IS NULL)),
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, author_id) REFERENCES carnet_members(workspace_id, user_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX carnet_wishes_distinct_match ON carnet_wishes(workspace_id, author_id, match_option)
  WHERE visibility = 'match';
