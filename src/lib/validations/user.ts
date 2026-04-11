import { z } from "zod";

export const memberRoleSchema = z.enum(["owner", "admin", "member"]);

export const inviteUserSchema = z.object({
  email: z.string().email("올바른 이메일을 입력해 주세요"),
  role: memberRoleSchema.default("member"),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
