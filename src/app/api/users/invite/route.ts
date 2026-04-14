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

  // Look up user in the public users table by email (NextAuth users)
  const { data: existingUser } = await serviceClient
    .from("users")
    .select("id")
    .eq("email", email)
    .single();

  if (existingUser) {
    // User already signed up — add to workspace
    const { error: memberError } = await serviceClient
      .from("workspace_members")
      .upsert(
        { workspace_id: workspaceId, user_id: existingUser.id, role },
        { onConflict: "workspace_id,user_id" }
      );

    if (memberError) {
      return NextResponse.json({ error: memberError.message }, { status: 500 });
    }

    return NextResponse.json({ data: { userId: existingUser.id, invited: false } });
  }

  // User hasn't signed up yet — can't add them until they log in with Google
  return NextResponse.json(
    {
      error: `${email} 사용자가 아직 가입하지 않았습니다. 먼저 Google로 로그인하도록 안내해주세요.`,
    },
    { status: 404 }
  );
}
