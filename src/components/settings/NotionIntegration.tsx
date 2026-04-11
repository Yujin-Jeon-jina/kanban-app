"use client";

import { useState } from "react";
import { CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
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

interface NotionIntegrationProps {
  isConnected: boolean;
  currentDatabaseId: string | null;
  syncDirection: string;
  lastSynced?: string | null;
}

interface NotionFormData {
  notion_token: string;
  notion_database_id: string;
  sync_direction: "push" | "pull" | "bidirectional";
}

export function NotionIntegration({
  isConnected,
  currentDatabaseId,
  syncDirection,
  lastSynced,
}: NotionIntegrationProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  const { register, handleSubmit, control } = useForm<NotionFormData>({
    defaultValues: {
      notion_token: "",
      notion_database_id: currentDatabaseId ?? "",
      sync_direction: (syncDirection as NotionFormData["sync_direction"]) ?? "push",
    },
  });

  async function onSave(data: NotionFormData) {
    setIsSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/integrations/notion/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (res.ok) {
        setSaveMsg("Notion 연동이 저장되었습니다.");
        window.location.reload();
      } else {
        setSaveMsg(`오류: ${json.error}`);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSync(direction?: string) {
    setIsSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/integrations/notion/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const json = await res.json();
      if (res.ok) {
        const d = json.data;
        setSyncResult(
          `동기화 완료 — ${
            d.synced !== undefined
              ? `${d.synced}개 업데이트`
              : `push: ${d.pushed_synced}개, pull: ${d.pulled_synced}개 업데이트 / ${d.pulled_created}개 생성`
          }`
        );
      } else {
        setSyncResult(`오류: ${json.error}`);
      }
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!window.confirm("Notion 연동을 해제하시겠습니까?")) return;
    await fetch("/api/integrations/notion/connect", { method: "DELETE" });
    window.location.reload();
  }

  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="4" fill="black"/>
              <path
                d="M7 6h10v12H7zM7 6l2 2M17 6l-2 2M7 18l2-2M17 18l-2-2"
                stroke="white"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Notion</h3>
            <p className="text-sm text-gray-500">태스크를 Notion DB와 동기화하세요</p>
          </div>
        </div>
        {isConnected ? (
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

      <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
        <div className="space-y-1">
          <Label htmlFor="notion-token">Internal Integration Token</Label>
          <Input
            id="notion-token"
            type="password"
            placeholder="secret_..."
            {...register("notion_token")}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="notion-db-id">Database ID</Label>
          <Input
            id="notion-db-id"
            placeholder="32자리 UUID (URL에서 복사)"
            {...register("notion_database_id")}
          />
        </div>

        <div className="space-y-1">
          <Label>동기화 방향</Label>
          <Controller
            name="sync_direction"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="push">Push (칸반 → Notion)</SelectItem>
                  <SelectItem value="pull">Pull (Notion → 칸반)</SelectItem>
                  <SelectItem value="bidirectional">양방향</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? "저장 중..." : "저장"}
          </Button>
          {isConnected && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSync()}
                disabled={isSyncing}
                className="gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "동기화 중..." : "지금 동기화"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDisconnect}
                className="text-red-500 hover:bg-red-50"
              >
                연결 해제
              </Button>
            </>
          )}
        </div>

        {saveMsg && <p className="text-sm text-gray-600">{saveMsg}</p>}
        {syncResult && <p className="text-sm text-green-600">{syncResult}</p>}
      </form>

      {lastSynced && (
        <p className="mt-3 text-xs text-gray-400">마지막 동기화: {lastSynced}</p>
      )}

      <p className="mt-2 text-xs text-gray-400">
        Notion 인테그레이션 설정: Settings → Integrations → New Integration
      </p>
    </div>
  );
}
