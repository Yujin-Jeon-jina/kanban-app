-- Performance indexes

-- Tasks: common query patterns
CREATE INDEX idx_tasks_workspace_status ON tasks (workspace_id, status);
CREATE INDEX idx_tasks_workspace_position ON tasks (workspace_id, status, position);
CREATE INDEX idx_tasks_due_date ON tasks (due_date) WHERE due_date IS NOT NULL;
CREATE INDEX idx_tasks_created_by ON tasks (created_by);
CREATE INDEX idx_tasks_notion_page ON tasks (notion_page_id) WHERE notion_page_id IS NOT NULL;

-- Task assignees
CREATE INDEX idx_task_assignees_user ON task_assignees (user_id);
CREATE INDEX idx_task_assignees_task ON task_assignees (task_id);

-- Workspace members
CREATE INDEX idx_workspace_members_user ON workspace_members (user_id);
CREATE INDEX idx_workspace_members_workspace ON workspace_members (workspace_id);

-- Labels
CREATE INDEX idx_labels_workspace ON labels (workspace_id);

-- Comments
CREATE INDEX idx_task_comments_task ON task_comments (task_id, created_at);
