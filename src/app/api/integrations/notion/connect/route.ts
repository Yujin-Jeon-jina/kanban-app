import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { Client } from "@notionhq/client";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { notion_token, notion_database_id, sync_direction } = await req.json();

  if (!notion_token) {
    return NextResponse.json({ error: "notion_token required" }, { status: 400 });
  }

  // Validate token by calling Notion API
  try {
    const notion = new Client({ auth: notion_token });
    await notion.users.me({});
  } catch {
    return NextResponse.json(
      { error: "Invalid Notion token. Please check your Internal Integration Token." },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();
  const { error } = await supabase.from("user_integrations").upsert(
    {
      user_id: session.user.id,
      notion_access_token: notion_token,
      notion_database_id: notion_database_id ?? null,
      notion_sync_enabled: true,
      notion_sync_direction: sync_direction ?? "push",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data: { ok: true } });
}

// DELETE: Disconnect Notion
export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  await supabase.from("user_integrations").update({
    notion_access_token: null,
    notion_database_id: null,
    notion_sync_enabled: false,
    updated_at: new Date().toISOString(),
  }).eq("user_id", session.user.id);

  return NextResponse.json({ data: { ok: true } });
}
