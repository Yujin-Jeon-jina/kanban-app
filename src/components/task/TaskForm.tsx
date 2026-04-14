"use client";

import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createTaskSchema, type CreateTaskInput } from "@/lib/validations/task";
import { BOARD_COLUMNS, PRIORITY_LABELS } from "@/types";
import type { TaskStatus, TaskPriority } from "@/types";

interface Member {
  user_id: string;
  user: { id: string; name: string; avatar_url: string | null };
}

interface TaskFormProps {
  workspaceId?: string;
  defaultValues?: Partial<CreateTaskInput>;
  onSubmit: (data: CreateTaskInput) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function TaskForm({ workspaceId, defaultValues, onSubmit, onCancel, isLoading }: TaskFormProps) {
  const [members, setMembers] = useState<Member[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    fetch(`/api/users?workspace_id=${workspaceId}`)
      .then((r) => r.json())
      .then((d) => setMembers(d.data ?? []))
      .catch(() => {});
  }, [workspaceId]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateTaskInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createTaskSchema) as any,
    defaultValues: {
      title: "",
      description: "",
      status: "대기중",
      priority: "medium",
      assignee_ids: [],
      ...defaultValues,
    },
  });

  const selectedAssignees = watch("assignee_ids") ?? [];

  function toggleAssignee(userId: string) {
    const current = selectedAssignees;
    if (current.includes(userId)) {
      setValue("assignee_ids", current.filter((id) => id !== userId));
    } else {
      setValue("assignee_ids", [...current, userId]);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Title */}
      <div className="space-y-1">
        <Label htmlFor="title">제목 *</Label>
        <Input
          id="title"
          placeholder="태스크 제목을 입력하세요"
          {...register("title")}
          autoFocus
        />
        {errors.title && (
          <p className="text-xs text-red-500">{errors.title.message}</p>
        )}
      </div>

      {/* Description */}
      <div className="space-y-1">
        <Label htmlFor="description">설명</Label>
        <Textarea
          id="description"
          placeholder="상세 내용을 입력하세요"
          rows={3}
          {...register("description")}
        />
      </div>

      {/* Due date */}
      <div className="space-y-1">
        <Label htmlFor="due_date">마감일</Label>
        <Input
          id="due_date"
          type="datetime-local"
          {...register("due_date")}
        />
      </div>

      {/* Status + Priority */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>상태</Label>
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BOARD_COLUMNS.map((col) => (
                    <SelectItem key={col.status} value={col.status}>
                      {col.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="space-y-1">
          <Label>우선순위</Label>
          <Controller
            name="priority"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(PRIORITY_LABELS) as [TaskPriority, string][]).map(
                    ([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      {/* Assignees */}
      {members.length > 0 && (
        <div className="space-y-1">
          <Label>담당자</Label>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const selected = selectedAssignees.includes(m.user_id);
              return (
                <button
                  key={m.user_id}
                  type="button"
                  onClick={() => toggleAssignee(m.user_id)}
                  className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                    selected
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-gray-200 text-gray-600 hover:border-gray-400"
                  }`}
                >
                  {m.user?.name ?? m.user_id}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "저장 중..." : "저장"}
        </Button>
      </div>
    </form>
  );
}
