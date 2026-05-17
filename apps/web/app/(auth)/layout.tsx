/**
 * Layout for auth pages (sign-in, sign-up).
 * Centered card layout — no navigation chrome.
 */

import type { Metadata } from "next";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t.app.title,
};

type AuthLayoutProps = {
  children: React.ReactNode;
};

// Next.js requires default export for layout files
export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
