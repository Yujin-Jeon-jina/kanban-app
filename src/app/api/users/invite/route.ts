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

  // Look up existing user by email
  const { data: existingUsers } = await serviceClient
    .from("user_profiles")
    .select("id")
    .eq("id", (
      await serviceClient
        .from("auth.users")
        .select("id")
        .eq("email", email)
        .single()
    ).data?.id ?? "");

  let userId: string | null = null;

  // Try to find user via auth admin API
  const { data: authUsers } = await serviceClient.auth.admin.listUsers();
  const existingAuthUser = authUsers?.users?.find((u) => u.email === email);

  if (existingAuthUser) {
    userId = existingAuthUser.id;

    // Add to workspace
    const { error: memberError } = await serviceClient
      .from("workspace_members")
      .upsert(
        { workspace_id: workspaceId, user_id: userId, role },
        { onConflict: "workspace_id,user_id" }
      );

    if (memberError) {
      return NextResponse.json({ error: memberError.message }, { status: 500 });
    }

    return NextResponse.json({ data: { userId, invited: false } });
  }

  // User doesn't exist — send invite email
  const { data: inviteData, error: inviteError } =
    await serviceClient.auth.admin.inviteUserByEmail(email, {
      data: { workspace_id: workspaceId, role },
    });

  if (inviteError) {
    return NextResponse.json({ error: inviteError.message }, { status: 500 });
  }

  return NextResponse.json(
    { data: { userId: inviteData.user.id, invited: true } },
    { status: 201 }
  );
}
