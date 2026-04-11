-- Renormalize task positions within a column (call after ~50 reorders)
-- Multiplies all positions by 1000 to restore float gap
CREATE OR REPLACE FUNCTION renormalize_task_positions(p_workspace_id UUID, p_status TEXT)
RETURNS void AS $$
DECLARE
  task_record RECORD;
  new_pos DOUBLE PRECISION := 1000;
BEGIN
  FOR task_record IN
    SELECT id FROM tasks
    WHERE workspace_id = p_workspace_id AND status = p_status
    ORDER BY position
  LOOP
    UPDATE tasks SET position = new_pos WHERE id = task_record.id;
    new_pos := new_pos + 1000;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get next available position at end of a column
CREATE OR REPLACE FUNCTION get_column_max_position(p_workspace_id UUID, p_status TEXT)
RETURNS DOUBLE PRECISION AS $$
  SELECT COALESCE(MAX(position), 0) + 1000
  FROM tasks
  WHERE workspace_id = p_workspace_id AND status = p_status;
$$ LANGUAGE sql SECURITY DEFINER;
