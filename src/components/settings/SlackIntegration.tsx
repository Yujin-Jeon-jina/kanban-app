"use client";

import { useState } from "react";
import { CheckCircle, XCircle, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface SlackIntegrationProps {
  currentWebhookUrl: string | null;
  notifyAssigned: boolean;
  notifyStatusChange: boolean;
  notifyDueDateHours: number;
  isAdmin: boolean;
}

interface SlackFormData {
  webhook_url: string;
  notify_assigned: boolean;
  notify_status_change: boolean;
  notify_due_date_hours: number;
}

export function SlackIntegration({
  currentWebhookUrl,
  notifyAssigned,
  notifyStatusChange,
  notifyDueDateHours,
  isAdmin,
}: SlackIntegrationProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [testMsg, setTestMsg] = useState<string | null>(null);

  const { register, handleSubmit } = useForm<SlackFormData>({
    defaultValues: {
      webhook_url: currentWebhookUrl ?? "",
      notify_assigned: notifyAssigned,
      notify_status_change: notifyStatusChange,
      notify_due_date_hours: notifyDueDateHours,
    },
  });

  async function onSave(data: SlackFormData) {
    setIsSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/integrations/slack/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setSaveMsg("설정이 저장되었습니다.");
      } else {
        setSaveMsg("저장에 실패했습니다.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTest() {
    setIsTesting(true);
    setTestMsg(null);
    try {
      const res = await fetch("/api/integrations/slack/webhook");
      const data = await res.json();
      if (data.data?.ok) {
        setTestMsg("✅ 테스트 메시지를 전송했습니다.");
      } else {
        setTestMsg(`❌ 실패: ${data.error ?? data.data?.error}`);
      }
    } finally {
      setIsTesting(false);
    }
  }

  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="4" fill="#611f69"/>
              <path
                d="M8.5 13.5a1.5 1.5 0 01-3 0V8.5a1.5 1.5 0 013 0v5zm3 3a1.5 1.5 0 010 3 1.5 1.5 0 010-3zm7-7a1.5 1.5 0 010 3H13.5V9.5a1.5 1.5 0 013 0zm-3 7a1.5 1.5 0 013 0 1.5 1.5 0 01-1.5 1.5H13v-1.5zm-7-7a1.5 1.5 0 010-3 1.5 1.5 0 011.5 1.5V11H8.5zm7 3a1.5 1.5 0 01-3 0v-5a1.5 1.5 0 013 0v5zm-10 0a1.5 1.5 0 010 3H2a1.5 1.5 0 010-3h3.5z"
                fill="white"
              />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Slack</h3>
            <p className="text-sm text-gray-500">워크스페이스 전체 알림을 Slack으로 받으세요</p>
          </div>
        </div>
        {currentWebhookUrl ? (
          <div className="flex items-center gap-1.5 text-sm text-green-600">
            <CheckCircle className="h-4 w-4" />
            연결됨
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-sm text-gray-400">
            <XCircle className="h-4 w-4" />
            미연결
          </div>
        )}
      </div>

      {!isAdmin && (
        <p className="mt-3 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
          Slack 설정은 관리자(owner/admin)만 변경할 수 있습니다.
        </p>
      )}

      <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
        <div className="space-y-1">
          <Label htmlFor="slack-webhook">Incoming Webhook URL</Label>
          <div className="flex gap-2">
            <Input
              id="slack-webhook"
              type="url"
              placeholder="https://hooks.slack.com/services/..."
              {...register("webhook_url")}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTest}
              disabled={isTesting}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {isTesting ? "전송 중..." : "테스트"}
            </Button>
          </div>
          {testMsg && (
            <p className="text-xs text-gray-600">{testMsg}</p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700">알림 설정</p>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" {...register("notify_assigned")} className="rounded" />
            태스크 배정 시 알림
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" {...register("notify_status_change")} className="rounded" />
            상태 변경 시 알림
          </label>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">마감일</label>
            <Input
              type="number"
              min={1}
              max={72}
              {...register("notify_due_date_hours", { valueAsNumber: true })}
              className="w-16 text-center"
            />
            <span className="text-sm text-gray-600">시간 전 리마인드</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Button type="submit" size="sm" disabled={isSaving || !isAdmin}>
            {isSaving ? "저장 중..." : "저장"}
          </Button>
          {saveMsg && <p className="text-sm text-green-600">{saveMsg}</p>}
        </div>
      </form>

      <p className="mt-3 text-xs text-gray-400">
        Slack 앱 &gt; Incoming Webhooks에서 Webhook URL을 생성하세요.
        워크스페이스의 모든 팀원에게 동일한 채널로 알림이 전송됩니다.
        리마인드는 매일 자동으로 실행됩니다.
      </p>
    </div>
  );
}
