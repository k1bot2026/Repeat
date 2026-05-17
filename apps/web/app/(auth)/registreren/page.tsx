/**
 * Sign-up (registration) page — /registreren
 *
 * Server Component wrapper.
 * The actual form is a Client Component (SignUpForm) that handles
 * react-hook-form state and Better Auth client calls.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/forms/sign-up-form";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t.auth.pageTitle.signUp,
};

export default function RegistrerenPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t.auth.signUp}</h1>
        <p className="text-sm text-muted-foreground">{t.app.tagline}</p>
      </div>

      {/* Form */}
      <SignUpForm />

      {/* Footer link */}
      <p className="text-center text-sm text-muted-foreground">
        {t.auth.alreadyHaveAccount}{" "}
        <Link href="/inloggen" className="font-medium text-primary underline-offset-4 hover:underline">
          {t.auth.signInLink}
        </Link>
      </p>
    </div>
  );
}
