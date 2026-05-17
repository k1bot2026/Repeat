"use client";

/**
 * Sign-out button — client component.
 *
 * Uses Better Auth client to sign out and redirect to /inloggen.
 * Kept as a separate client component so the parent layout stays a server component.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/client";
import { t } from "@/lib/i18n";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    await signOut();
    router.push("/inloggen");
    router.refresh();
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => { void handleSignOut(); }}
      disabled={loading}
    >
      {t.auth.signOut}
    </Button>
  );
}
