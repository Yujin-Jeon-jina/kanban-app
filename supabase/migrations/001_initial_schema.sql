-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────
-- Workspaces
-- ─────────────────────────────────────────────
CREATE TABLE workspaces (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  owner_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- Workspace members
-- ─────────────────────────────────────────────
CREATE TABLE workspace_members (
  workspace_id  UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL DEFAULT 'member'
                  CHECK (role IN ('owner', 'admin', 'member')),
  joined_at     TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

-- ─────────────────────────────────────────────
-- User profiles (public mirror of auth.users)
-- ─────────────────────────────────────────────
CREATE TABLE user_profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- Per-user integration credentials
-- ─────────────────────────────────────────────
CREATE TABLE user_integrations (
  user_id                      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Google Calendar
  google_access_token          TEXT,
  google_refresh_token         TEXT,
  google_token_expiry          TIMESTAMPTZ,
  google_calendar_id           TEXT,
  -- Slack
  slack_webhook_url            TEXT,
  slack_notify_assigned        BOOLEAN DEFAULT true,
  slack_notify_status_change   BOOLEAN DEFAULT true,
  slack_notify_due_date_hours  INT DEFAULT 24,
  -- Notion
  notion_access_token          TEXT,
  notion_database_id           TEXT,
  notion_sync_enabled          BOOLEAN DEFAULT false,
  notion_sync_direction        TEXT DEFAULT 'push'
                                 CHECK (notion_sync_direction IN ('push', 'pull', 'bidirectional')),
  updated_at                   TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- Labels
-- ─────────────────────────────────────────────
CREATE TABLE labels (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  color         TEXT NOT NULL DEFAULT '#6366f1',
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (workspace_id, name)
);

-- ─────────────────────────────────────────────
-- Tasks
-- ─────────────────────────────────────────────
CREATE TABLE tasks (
  id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id                UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title                       TEXT NOT NULL,
  description                 TEXT,
  status                      TEXT NOT NULL DEFAULT '대기중'
                                CHECK (status IN ('대기중', '진행중', '완료', '보류')),
  priority                    TEXT NOT NULL DEFAULT 'medium'
                                CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  position                    DOUBLE PRECISION NOT NULL DEFAULT 0,
  due_date                    TIMESTAMPTZ,
  created_by                  UUID NOT NULL REFERENCES auth.users(id),
  google_calendar_event_id    TEXT,
  google_calendar_event_url   TEXT,
  notion_page_id              TEXT,
  slack_reminder_sent_at      TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- Task assignees (many-to-many)
-- ─────────────────────────────────────────────
CREATE TABLE task_assignees (
  task_id      UUID REFERENCES tasks(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_at  TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (task_id, user_id)
);

-- ─────────────────────────────────────────────
-- Task labels (many-to-many)
-- ─────────────────────────────────────────────
CREATE TABLE task_labels (
  task_id   UUID REFERENCES tasks(id) ON DELETE CASCADE,
  label_id  UUID REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)
);

-- ─────────────────────────────────────────────
-- Task comments
-- ─────────────────────────────────────────────
CREATE TABLE task_comments (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES auth.users(id),
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- Auto-update updated_at on tasks
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─────────────────────────────────────────────
-- Auto-create user_profile + workspace on first sign-in
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  ws_id UUID;
  ws_slug TEXT;
BEGIN
  -- Create user profile
  INSERT INTO user_profiles (id, name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  );

  -- Create default workspace
  ws_slug := lower(regexp_replace(
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    '[^a-z0-9]+', '-', 'g'
  )) || '-' || substring(NEW.id::text, 1, 6);

  INSERT INTO workspaces (name, slug, owner_id)
  VALUES (
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)) || '''s Workspace',
    ws_slug,
    NEW.id
  )
  RETURNING id INTO ws_id;

  -- Add as owner member
  INSERT INTO workspace_members (workspace_id, user_id, role)
  VALUES (ws_id, NEW.id, 'owner');

  -- Create empty integrations row
  INSERT INTO user_integrations (user_id) VALUES (NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────
ALTER TABLE workspaces          ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members   ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_integrations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE labels              ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks               ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_assignees      ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_labels         ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments       ENABLE ROW LEVEL SECURITY;

-- Workspaces: members can see their workspace
CREATE POLICY "members_see_workspace" ON workspaces
  FOR SELECT USING (
    id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

CREATE POLICY "owner_manage_workspace" ON workspaces
  FOR ALL USING (owner_id = auth.uid());

-- Workspace members
CREATE POLICY "members_see_members" ON workspace_members
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

CREATE POLICY "admins_manage_members" ON workspace_members
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- User profiles: everyone in shared workspace can see profiles
CREATE POLICY "profiles_are_readable" ON user_profiles
  FOR SELECT USING (true);

CREATE POLICY "users_own_profile" ON user_profiles
  FOR ALL USING (id = auth.uid());

-- Integrations: private to each user
CREATE POLICY "users_own_integrations" ON user_integrations
  FOR ALL USING (user_id = auth.uid());

-- Labels
CREATE POLICY "members_see_labels" ON labels
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

CREATE POLICY "members_manage_labels" ON labels
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

-- Tasks
CREATE POLICY "members_see_tasks" ON tasks
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

CREATE POLICY "members_manage_tasks" ON tasks
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

-- Task assignees
CREATE POLICY "members_see_assignees" ON task_assignees
  FOR SELECT USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "members_manage_assignees" ON task_assignees
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

-- Task labels
CREATE POLICY "members_see_task_labels" ON task_labels
  FOR SELECT USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "members_manage_task_labels" ON task_labels
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

-- Task comments
CREATE POLICY "members_see_comments" ON task_comments
  FOR SELECT USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "members_manage_comments" ON task_comments
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );
