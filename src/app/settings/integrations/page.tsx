import { requireAuth } from "@/lib/auth/helpers";
import { createServiceClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/layout/TopNav";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { GoogleCalIntegration } from "@/components/settings/GoogleCalIntegration";
import { SlackIntegration } from "@/components/settings/SlackIntegration";
import { NotionIntegration } from "@/components/settings/NotionIntegration";
import type { User, UserIntegrations } from "@/types";

export default async function IntegrationsPage() {
  const session = await requireAuth();
  const supabase = createServiceClient();

  const [{ data: profile }, { data: integrations }, { data: membership }] =
    await Promise.all([
      supabase.from("user_profiles").select("*").eq("id", session.user.id).single(),
      supabase
        .from("user_integrations")
        .select(
          "google_refresh_token, google_calendar_id, slack_webhook_url, slack_notify_assigned, slack_notify_status_change, slack_notify_due_date_hours, notion_access_token, notion_database_id, notion_sync_direction, updated_at"
        )
        .eq("user_id", session.user.id)
        .single(),
      supabase
        .from("workspace_members")
        .select("workspace:workspaces(name)")
        .eq("user_id", session.user.id)
        .order("joined_at")
        .limit(1)
        .single(),
    ]);

  const user: User = {
    id: session.user.id!,
    email: session.user.email ?? "",
    name: profile?.name ?? session.user.email ?? "사용자",
    avatar_url: profile?.avatar_url ?? session.user.image ?? null,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  const workspace = (membership?.workspace as { name: string } | null);
  const integ = integrations as Partial<UserIntegrations> | null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopNav user={user} workspaceName={workspace?.name ?? "내 워크스페이스"} />
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar />
        <main className="flex-1 overflow-auto p-8">
          <div className="max-w-2xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-gray-900">연동 설정</h1>
              <p className="text-sm text-gray-500 mt-1">
                외부 서비스와 칸반보드를 연결하세요
              </p>
            </div>

            <GoogleCalIntegration
              isConnected={!!integ?.google_refresh_token}
            />

            <SlackIntegration
              currentWebhookUrl={integ?.slack_webhook_url ?? null}
              notifyAssigned={integ?.slack_notify_assigned ?? true}
              notifyStatusChange={integ?.slack_notify_status_change ?? true}
              notifyDueDateHours={integ?.slack_notify_due_date_hours ?? 24}
            />

            <NotionIntegration
              isConnected={!!integ?.notion_access_token}
              currentDatabaseId={integ?.notion_database_id ?? null}
              syncDirection={integ?.notion_sync_direction ?? "push"}
              lastSynced={integ?.updated_at ?? null}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
