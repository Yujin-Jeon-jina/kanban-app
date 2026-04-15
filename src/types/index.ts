// ─── Core Enums ──────────────────────────────────────────────────────────────

export type TaskStatus = "대기중" | "진행중" | "완료" | "보류";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type MemberRole = "owner" | "admin" | "member";
export type NotificationTrigger =
  | "task_assigned"
  | "status_changed"
  | "due_date_approaching"
  | "task_completed";
export type NotionSyncDirection = "push" | "pull" | "bidirectional";

// ─── Users ───────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  created_at: string;
}

export interface WorkspaceMember {
  user_id: string;
  workspace_id: string;
  role: MemberRole;
  joined_at: string;
  user: User;
}

export interface UserIntegrations {
  user_id: string;
  // Google Calendar
  google_access_token: string | null;
  google_refresh_token: string | null;
  google_token_expiry: string | null;
  google_calendar_id: string | null;
  // Slack
  slack_webhook_url: string | null;
  slack_notify_assigned: boolean;
  slack_notify_status_change: boolean;
  slack_notify_due_date_hours: number;
  // Notion
  notion_access_token: string | null;
  notion_database_id: string | null;
  notion_sync_enabled: boolean;
  notion_sync_direction: NotionSyncDirection;
  updated_at: string;
}

// ─── Workspaces ───────────────────────────────────────────────────────────────

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  created_at: string;
  members?: WorkspaceMember[];
}

// ─── Labels ───────────────────────────────────────────────────────────────────

export interface Label {
  id: string;
  workspace_id: string;
  name: string;
  color: string;
  created_at: string;
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export interface TaskAssignee {
  task_id: string;
  user_id: string;
  assigned_at: string;
  user: User;
}

export interface TaskComment {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
  user: User;
}

export interface Task {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  due_date: string | null;
  archived: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  google_calendar_event_id: string | null;
  google_calendar_event_url: string | null;
  notion_page_id: string | null;
  slack_reminder_sent_at: string | null;
  archived: boolean;
  assignees?: TaskAssignee[];
  labels?: Label[];
  comments?: TaskComment[];
  creator?: User;
}

// ─── Board State ──────────────────────────────────────────────────────────────

export interface BoardColumn {
  status: TaskStatus;
  label: string;
  color: string;
  bgColor: string;
  tasks: Task[];
}

export type BoardState = Record<TaskStatus, Task[]>;

export const BOARD_COLUMNS: Omit<BoardColumn, "tasks">[] = [
  {
    status: "대기중",
    label: "대기중",
    color: "text-slate-600",
    bgColor: "bg-slate-100",
  },
  {
    status: "진행중",
    label: "진행중",
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  {
    status: "완료",
    label: "완료",
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  {
    status: "보류",
    label: "보류",
    color: "text-amber-600",
    bgColor: "bg-amber-50",
  },
];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "낮음",
  medium: "보통",
  high: "높음",
  urgent: "긴급",
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

// ─── Calendar ─────────────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  source: "task" | "google_calendar";
  resource?: Task;
  googleEventId?: string;
}

// ─── API Payloads ─────────────────────────────────────────────────────────────

export interface CreateTaskPayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_date?: string;
  assignee_ids?: string[];
  label_ids?: string[];
}

export interface UpdateTaskPayload extends Partial<CreateTaskPayload> {
  google_calendar_event_id?: string | null;
  google_calendar_event_url?: string | null;
  notion_page_id?: string | null;
  archived?: boolean;
}

export interface MoveTaskPayload {
  status: TaskStatus;
  position: number;
}

export interface InviteUserPayload {
  email: string;
  role?: MemberRole;
}

// ─── Integration Payloads ─────────────────────────────────────────────────────

export interface SlackNotificationPayload {
  task: Task;
  trigger: NotificationTrigger;
  actor?: User;
  oldStatus?: TaskStatus;
}

export interface GoogleCalendarEventPayload {
  task_id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  calendar_id?: string;
}

export interface NotionSyncPayload {
  task_ids?: string[];
  direction?: NotionSyncDirection;
}

// ─── API Response wrappers ────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  error?: string;
}

export interface ApiError {
  error: string;
  details?: unknown;
}
