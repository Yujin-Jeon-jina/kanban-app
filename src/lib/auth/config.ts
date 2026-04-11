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

      // Persist Google tokens to user_integrations table
      if (account.access_token && user.id) {
        try {
          const supabase = createServiceClient();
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
        } catch (err) {
          console.error("Failed to persist Google tokens:", err);
        }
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
