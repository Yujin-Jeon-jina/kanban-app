import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import { createServiceClient } from "@/lib/supabase/server";

export const authConfig: NextAuthConfig = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/calendar.events",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!account || account.provider !== "google") return true;
      if (!user.id || !user.email) return true;

      try {
        const supabase = createServiceClient();

        // 1. Upsert user into public.users
        await supabase.from("users").upsert(
          {
            id: user.id,
            email: user.email,
            name: user.name ?? user.email,
            avatar_url: user.image ?? null,
          },
          { onConflict: "id" }
        );

        // 2. Check if workspace already exists
        const { data: existing } = await supabase
          .from("workspace_members")
          .select("workspace_id")
          .eq("user_id", user.id)
          .limit(1)
          .single();

        if (!existing) {
          // 3. Create default workspace
          const slugBase = (user.name ?? user.email.split("@")[0])
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
          const slug = `${slugBase}-${user.id.slice(0, 6)}`;

          const { data: workspace } = await supabase
            .from("workspaces")
            .insert({
              name: `${user.name ?? user.email.split("@")[0]}'s Workspace`,
              slug,
              owner_id: user.id,
            })
            .select("id")
            .single();

          if (workspace) {
            // 4. Add as owner member
            await supabase.from("workspace_members").insert({
              workspace_id: workspace.id,
              user_id: user.id,
              role: "owner",
            });

            // 5. Create user profile
            await supabase.from("user_profiles").upsert(
              {
                id: user.id,
                name: user.name ?? user.email,
                avatar_url: user.image ?? null,
              },
              { onConflict: "id" }
            );

            // 6. Create empty integrations row
            await supabase
              .from("user_integrations")
              .insert({ user_id: user.id })
              .throwOnError();
          }
        }

        // 7. Persist Google tokens
        if (account.access_token) {
          await supabase.from("user_integrations").upsert(
            {
              user_id: user.id,
              google_access_token: account.access_token,
              google_refresh_token: account.refresh_token ?? null,
              google_token_expiry: account.expires_at
                ? new Date(account.expires_at * 1000).toISOString()
                : null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );
        }
      } catch (err) {
        console.error("signIn error:", err);
      }

      return true;
    },

    async jwt({ token, account, user }) {
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
      }
      if (user) {
        token.id = user.id;
      }
      return token;
    },

    async session({ session, token }) {
      session.user.id = token.id as string;
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};
