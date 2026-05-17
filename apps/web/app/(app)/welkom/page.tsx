/**
 * Welcome page — /welkom
 *
 * First-run onboarding screen shown to users with 0 automations.
 * Presents the AI-powered intent input: user describes what they want automated
 * in plain Dutch, and we match to the best template.
 *
 * Server Component: redirects back to / if user already has automations
 * (guards against accidentally landing here mid-tenure).
 *
 * Auth: guarded by the parent (app)/layout.tsx.
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { listAutomationsForUser } from "@/lib/automations/lifecycle";
import { IntentInput } from "@/app/(app)/welkom/intent-input";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `Welkom — ${t.app.title}`,
};

export default async function WelkomPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Layout handles the session check, but we need the userId here.
  if (!session) {
    redirect("/inloggen");
  }

  // If the user already has automations, send them to the dashboard.
  // This prevents experienced users from accidentally landing here.
  const automations = await listAutomationsForUser(session.user.id);
  if (automations.length > 0) {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-8">
      {/* Page header */}
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          {t.onboarding.welcomeTitle}
        </h1>
        <p className="text-base text-muted-foreground">
          {t.onboarding.welcomeIntro}
        </p>
      </div>

      {/* Intent input + example cards */}
      <IntentInput />
    </div>
  );
}
