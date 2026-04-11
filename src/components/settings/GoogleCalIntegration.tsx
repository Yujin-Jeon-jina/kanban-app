"use client";

import { useState } from "react";
import { ExternalLink, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signIn } from "next-auth/react";

interface GoogleCalIntegrationProps {
  isConnected: boolean;
}

export function GoogleCalIntegration({ isConnected }: GoogleCalIntegrationProps) {
  const [loading, setLoading] = useState(false);

  async function handleConnect() {
    setLoading(true);
    // Re-trigger Google OAuth with calendar scope
    await signIn("google", {
      callbackUrl: "/settings/integrations",
      scope: "openid email profile https://www.googleapis.com/auth/calendar.events",
    });
  }

  async function handleDisconnect() {
    setLoading(true);
    try {
      await fetch("/api/integrations/google-calendar/disconnect", { method: "POST" });
      window.location.reload();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {/* Google Calendar icon */}
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
            <svg className="h-6 w-6" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/>
              <path fill="white" d="M7 11h10v2H7z"/>
              <path fill="white" d="M11 7h2v10h-2z"/>
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Google Calendar</h3>
            <p className="text-sm text-gray-500">태스크를 구글 캘린더 이벤트로 등록하세요</p>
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

      <div className="mt-4 flex gap-2">
        {isConnected ? (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              disabled={loading}
              className="text-red-500 hover:border-red-300 hover:bg-red-50"
            >
              연결 해제
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a
                href="https://calendar.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Google Calendar 열기
              </a>
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={handleConnect} disabled={loading}>
            {loading ? "연결 중..." : "Google로 연결하기"}
          </Button>
        )}
      </div>

      <p className="mt-3 text-xs text-gray-400">
        로그인에 사용한 Google 계정의 캘린더에 이벤트가 추가됩니다.
        마감일이 설정된 태스크에서 &quot;Google 캘린더에 추가&quot; 버튼을 사용하세요.
      </p>
    </div>
  );
}
