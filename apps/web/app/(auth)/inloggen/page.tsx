/**
 * Sign-in page — /inloggen
 *
 * Server Component wrapper.
 * The actual form is a Client Component (SignInForm) that handles
 * react-hook-form state and Better Auth client calls.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/components/forms/sign-in-form";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t.auth.pageTitle.signIn,
};

export default function InloggenPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t.auth.signIn}</h1>
        <p className="text-sm text-muted-foreground">{t.app.tagline}</p>
      </div>

      {/* Form */}
      <SignInForm />

      {/* Footer link */}
      <p className="text-center text-sm text-muted-foreground">
        {t.auth.noAccountYet}{" "}
        <Link href="/registreren" className="font-medium text-primary underline-offset-4 hover:underline">
          {t.auth.signUpLink}
        </Link>
      </p>
    </div>
  );
}
