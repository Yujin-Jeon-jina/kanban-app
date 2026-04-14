-- Add archived flag to tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX idx_tasks_archived ON tasks (workspace_id, archived) WHERE archived = false;
