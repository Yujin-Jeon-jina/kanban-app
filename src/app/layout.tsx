import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { ToastProvider, ToastViewport } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "칸반보드",
  description: "팀 업무 관리 칸반보드",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <SessionProvider>
          <ToastProvider>
            {children}
            <ToastViewport />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
