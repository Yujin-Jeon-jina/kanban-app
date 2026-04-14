import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { inviteUserSchema } from "@/lib/validations/user";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspace_id");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspace_id required" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = inviteUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { email, role } = parsed.data;
  const supabase = await createClient();
  const serviceClient = createServiceClient();

  // Check if current user has admin/owner rights
  const { data: currentMember } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", session.user.id)
    .single();

  if (!currentMember || !["owner", "admin"].includes(currentMember.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Look up user by email in our custom users table (NextAuth-compatible)
  const { data: existingUser } = await serviceClient
    .from("users")
    .select("id, name, avatar_url")
    .eq("email", email)
    .single();

  if (!existingUser) {
    return NextResponse.json(
      {
        error:
          "가입된 사용자를 찾을 수 없습니다. 해당 사용자가 먼저 Google로 로그인해야 합니다.",
      },
      { status: 404 }
    );
  }

  // Add to workspace
  const { error: memberError } = await serviceClient
    .from("workspace_members")
    .upsert(
      { workspace_id: workspaceId, user_id: existingUser.id, role },
      { onConflict: "workspace_id,user_id" }
    );

  if (memberError) {
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  // Ensure user_profiles row exists
  await serviceClient.from("user_profiles").upsert(
    {
      id: existingUser.id,
      name: existingUser.name ?? email,
      avatar_url: existingUser.avatar_url ?? null,
    },
    { onConflict: "id" }
  );

  // Ensure user_integrations row exists
  await serviceClient
    .from("user_integrations")
    .upsert({ user_id: existingUser.id }, { onConflict: "user_id" });

  return NextResponse.json({ data: { userId: existingUser.id, invited: false } });
}
