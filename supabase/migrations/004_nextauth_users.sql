-- Replace auth.users references with a public users table for NextAuth compatibility

-- 1. Create public users table (NextAuth user IDs are strings, not UUIDs)
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  name        TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- 2. Drop old trigger (won't fire with NextAuth)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

-- 3. workspaces.owner_id: UUID -> TEXT
ALTER TABLE workspaces DROP CONSTRAINT workspaces_owner_id_fkey;
ALTER TABLE workspaces ALTER COLUMN owner_id TYPE TEXT;
ALTER TABLE workspaces ADD CONSTRAINT workspaces_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE;

-- 4. workspace_members.user_id: UUID -> TEXT (composite PK must be dropped first)
ALTER TABLE workspace_members DROP CONSTRAINT workspace_members_pkey;
ALTER TABLE workspace_members DROP CONSTRAINT workspace_members_user_id_fkey;
ALTER TABLE workspace_members ALTER COLUMN user_id TYPE TEXT;
ALTER TABLE workspace_members ADD CONSTRAINT workspace_members_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE workspace_members ADD PRIMARY KEY (workspace_id, user_id);

-- 5. user_profiles.id: UUID -> TEXT
ALTER TABLE user_profiles DROP CONSTRAINT user_profiles_id_fkey;
ALTER TABLE user_profiles DROP CONSTRAINT user_profiles_pkey CASCADE;
ALTER TABLE user_profiles ALTER COLUMN id TYPE TEXT;
ALTER TABLE user_profiles ADD PRIMARY KEY (id);
ALTER TABLE user_profiles ADD CONSTRAINT user_profiles_id_fkey
  FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE;

-- 6. user_integrations.user_id: UUID -> TEXT
ALTER TABLE user_integrations DROP CONSTRAINT user_integrations_user_id_fkey;
ALTER TABLE user_integrations DROP CONSTRAINT user_integrations_pkey CASCADE;
ALTER TABLE user_integrations ALTER COLUMN user_id TYPE TEXT;
ALTER TABLE user_integrations ADD PRIMARY KEY (user_id);
ALTER TABLE user_integrations ADD CONSTRAINT user_integrations_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- 7. tasks.created_by: UUID -> TEXT
ALTER TABLE tasks DROP CONSTRAINT tasks_created_by_fkey;
ALTER TABLE tasks ALTER COLUMN created_by TYPE TEXT;
ALTER TABLE tasks ADD CONSTRAINT tasks_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES users(id);

-- 8. task_assignees.user_id: UUID -> TEXT (composite PK must be dropped first)
ALTER TABLE task_assignees DROP CONSTRAINT task_assignees_pkey;
ALTER TABLE task_assignees DROP CONSTRAINT task_assignees_user_id_fkey;
ALTER TABLE task_assignees ALTER COLUMN user_id TYPE TEXT;
ALTER TABLE task_assignees ADD CONSTRAINT task_assignees_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE task_assignees ADD PRIMARY KEY (task_id, user_id);

-- 9. task_comments.user_id: UUID -> TEXT
ALTER TABLE task_comments DROP CONSTRAINT task_comments_user_id_fkey;
ALTER TABLE task_comments ALTER COLUMN user_id TYPE TEXT;
ALTER TABLE task_comments ADD CONSTRAINT task_comments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- 10. Disable RLS (security is handled at the API layer using service client)
ALTER TABLE workspaces        DISABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles     DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_integrations DISABLE ROW LEVEL SECURITY;
ALTER TABLE labels            DISABLE ROW LEVEL SECURITY;
ALTER TABLE tasks             DISABLE ROW LEVEL SECURITY;
ALTER TABLE task_assignees    DISABLE ROW LEVEL SECURITY;
ALTER TABLE task_labels       DISABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments     DISABLE ROW LEVEL SECURITY;
