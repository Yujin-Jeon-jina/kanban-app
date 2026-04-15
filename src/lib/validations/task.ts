import { z } from "zod";

export const taskStatusSchema = z.enum(["대기중", "진행중", "완료", "보류"]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export const createTaskSchema = z.object({
  title: z.string().min(1, "제목을 입력해 주세요").max(500),
  description: z.string().max(10000).optional(),
  status: taskStatusSchema.default("대기중"),
  priority: taskPrioritySchema.default("medium"),
  due_date: z.string().optional().nullable().transform((v) => {
    if (!v || v === "") return undefined;
    // datetime-local returns "YYYY-MM-DDTHH:mm" without timezone — append local offset
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) {
      const offset = -new Date().getTimezoneOffset();
      const sign = offset >= 0 ? "+" : "-";
      const h = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
      const m = String(Math.abs(offset) % 60).padStart(2, "0");
      return `${v}:00${sign}${h}:${m}`;
    }
    return v;
  }),
  assignee_ids: z.array(z.string().uuid()).default([]),
  label_ids: z.array(z.string().uuid()).default([]),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  google_calendar_event_id: z.string().optional().nullable(),
  google_calendar_event_url: z.string().url().optional().nullable(),
  notion_page_id: z.string().optional().nullable(),
  archived: z.boolean().optional(),
});

export const moveTaskSchema = z.object({
  status: taskStatusSchema,
  position: z.number().finite(),
});

export const createCommentSchema = z.object({
  content: z.string().min(1, "내용을 입력해 주세요").max(5000),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
