"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteUserSchema, type InviteUserInput } from "@/lib/validations/user";

interface InviteUserFormProps {
  workspaceId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export function InviteUserForm({ workspaceId, onSuccess, onCancel }: InviteUserFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<InviteUserInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(inviteUserSchema) as any,
    defaultValues: { role: "member" },
  });

  async function onSubmit(data: InviteUserInput) {
    setIsLoading(true);
    setServerError(null);
    try {
      const res = await fetch(`/api/users/invite?workspace_id=${workspaceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSuccessMsg(
        json.data.invited
          ? `초대 이메일을 ${data.email}로 발송했습니다.`
          : `${data.email}님이 워크스페이스에 추가되었습니다.`
      );
      setTimeout(onSuccess, 1500);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "초대에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  }

  if (successMsg) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">{successMsg}</div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="space-y-1">
          <Label htmlFor="invite-email">이메일</Label>
          <Input
            id="invite-email"
            type="email"
            placeholder="teammate@example.com"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-red-500">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label>권한</Label>
          <Select
            value={watch("role")}
            onValueChange={(v) => setValue("role", v as InviteUserInput["role"])}
          >
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="member">멤버</SelectItem>
              <SelectItem value="admin">관리자</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {serverError && (
        <p className="text-xs text-red-500">{serverError}</p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" size="sm" disabled={isLoading}>
          {isLoading ? "전송 중..." : "초대하기"}
        </Button>
      </div>
    </form>
  );
}
