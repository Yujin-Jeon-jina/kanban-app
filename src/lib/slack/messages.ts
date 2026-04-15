import type { Task, TaskStatus, User } from "@/types";

function formatKST(dateStr: string): string {
  return new Date(dateStr).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATUS_EMOJI: Record<TaskStatus, string> = {
  대기중: "⏳",
  진행중: "🔄",
  완료: "✅",
  보류: "⏸️",
};

const STATUS_COLOR: Record<TaskStatus, string> = {
  대기중: "#94a3b8",
  진행중: "#3b82f6",
  완료: "#22c55e",
  보류: "#f59e0b",
};

function taskBlock(task: Task, assigneeNames?: string[]) {
  const fields = [
    { type: "mrkdwn", text: `*상태:* ${STATUS_EMOJI[task.status]} ${task.status}` },
    {
      type: "mrkdwn",
      text: task.due_date
        ? `*마감일:* ${formatKST(task.due_date)}`
        : "*마감일:* 없음",
    },
  ];

  if (assigneeNames && assigneeNames.length > 0) {
    fields.push({
      type: "mrkdwn",
      text: `*담당자:* ${assigneeNames.join(", ")}`,
    });
  }

  return { type: "section", fields };
}

export function taskAssignedMessage(task: Task, actor?: User, assigneeNames?: string[]) {
  const actorName = actor?.name ?? "누군가";
  return {
    attachments: [
      {
        color: STATUS_COLOR[task.status],
        blocks: [
          {
            type: "header",
            text: { type: "plain_text", text: "📋 태스크가 배정되었습니다" },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*${task.title}*\n_${actorName}님이 배정했습니다._`,
            },
          },
          taskBlock(task, assigneeNames),
        ],
      },
    ],
  };
}

export function statusChangedMessage(
  task: Task,
  oldStatus: TaskStatus,
  newStatus: TaskStatus,
  actor?: User,
  assigneeNames?: string[]
) {
  const actorName = actor?.name ?? "누군가";
  return {
    attachments: [
      {
        color: STATUS_COLOR[newStatus],
        blocks: [
          {
            type: "header",
            text: { type: "plain_text", text: "🔄 태스크 상태가 변경되었습니다" },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*${task.title}*\n${STATUS_EMOJI[oldStatus]} ${oldStatus} → ${STATUS_EMOJI[newStatus]} ${newStatus}\n_${actorName}님이 변경했습니다._`,
            },
          },
          taskBlock(task, assigneeNames),
        ],
      },
    ],
  };
}

export function dueDateReminderMessage(task: Task, assigneeNames?: string[]) {
  return {
    attachments: [
      {
        color: "#ef4444",
        blocks: [
          {
            type: "header",
            text: { type: "plain_text", text: "⏰ 마감일 알림" },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*${task.title}*\n마감일이 24시간 이내입니다!`,
            },
          },
          taskBlock(task, assigneeNames),
        ],
      },
    ],
  };
}
