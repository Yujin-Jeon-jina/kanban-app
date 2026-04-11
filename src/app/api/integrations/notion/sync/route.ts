import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import {
  syncAllTasksToNotion,
  pullFromNotion,
} from "@/lib/notion/sync";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { direction } = await req.json().catch(() => ({}));
  const supabase = await createClient();

  // Get workspace
  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", session.user.id)
    .order("joined_at")
    .limit(1)
    .single();

  if (!membership) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  try {
    let result: Record<string, number> = {};

    if (direction === "pull") {
      result = await pullFromNotion(session.user.id, membership.workspace_id);
    } else if (direction === "bidirectional") {
      const pullResult = await pullFromNotion(session.user.id, membership.workspace_id);
      const pushResult = await syncAllTasksToNotion(session.user.id, membership.workspace_id);
      result = {
        pulled_synced: pullResult.synced,
        pulled_created: pullResult.created,
        pushed_synced: pushResult.synced,
      };
    } else {
      // Default: push
      result = await syncAllTasksToNotion(session.user.id, membership.workspace_id);
    }

    return NextResponse.json({ data: { ok: true, ...result } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
