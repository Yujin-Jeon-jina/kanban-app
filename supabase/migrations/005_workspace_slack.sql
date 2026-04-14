-- Add workspace-level Slack integration columns
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS slack_webhook_url TEXT;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS slack_notify_assigned BOOLEAN DEFAULT true;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS slack_notify_status_change BOOLEAN DEFAULT true;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS slack_notify_due_date_hours INT DEFAULT 24;

-- Allow admins/owners to update workspace settings (including Slack)
CREATE POLICY "admins_update_workspace" ON workspaces
  FOR UPDATE USING (
    id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );
