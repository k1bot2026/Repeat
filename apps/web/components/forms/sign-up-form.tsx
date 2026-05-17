"use client";

/**
 * Sign-up (registration) form component.
 *
 * Uses react-hook-form + Zod for validation (client-side).
 * Better Auth validates server-side on submit.
 * All user-facing strings via t.auth.*.
 *
 * NOTE: useSearchParams() is used for the post-signup redirect ("next" param).
 * The exported SignUpForm wraps the inner component in <Suspense> to satisfy
 * Next.js static generation requirements.
 */

import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUp, signIn } from "@/lib/auth/client";
import { t } from "@/lib/i18n";

const signUpSchema = z.object({
  name: z
    .string()
    .min(1, t.auth.errors.nameRequired)
    .min(2, t.auth.errors.nameTooShort),
  email: z
    .string()
    .min(1, t.auth.errors.emailRequired)
    .email(t.auth.errors.emailInvalid),
  password: z
    .string()
    .min(1, t.auth.errors.passwordRequired)
    .min(8, t.auth.errors.passwordTooShort),
});

type SignUpFormInput = z.infer<typeof signUpSchema>;

/**
 * Public export — wrapped in Suspense to satisfy Next.js static prerender
 * requirements (useSearchParams must be in a Suspense boundary).
 */
export function SignUpForm() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
      <SignUpFormInner />
    </Suspense>
  );
}

function SignUpFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormInput>({
    resolver: zodResolver(signUpSchema),
  });

  async function onSubmit(data: SignUpFormInput) {
    setServerError(null);

    const result = await signUp.email({
      name: data.name,
      email: data.email,
      password: data.password,
    });

    if (result.error) {
      const code = result.error.code;
      if (code === "USER_ALREADY_EXISTS" || code === "EMAIL_ALREADY_EXISTS") {
        setServerError(t.auth.errors.emailInUse);
      } else {
        setServerError(t.auth.errors.generic);
      }
      return;
    }

    // Auto sign-in is enabled in Better Auth config — redirect after success
    const next = searchParams.get("next") ?? "/";
    router.push(next);
    router.refresh();
  }

  async function handleGoogleSignIn() {
    setServerError(null);
    const result = await signIn.social({
      provider: "google",
      callbackURL: searchParams.get("next") ?? "/",
    });

    if (result.error) {
      setServerError(t.auth.errors.googleFailed);
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Google OAuth button */}
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => { void handleGoogleSignIn(); }}
        disabled={isSubmitting}
      >
        <GoogleIcon />
        {t.auth.continueWithGoogle}
      </Button>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">{t.auth.orDivider}</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* Registration form */}
      <form onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">{t.auth.name}</Label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder={t.auth.namePlaceholder}
            aria-invalid={errors.name ? "true" : "false"}
            {...register("name")}
          />
          {errors.name && (
            <p role="alert" className="text-sm text-destructive">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t.auth.emailPlaceholder}
            aria-invalid={errors.email ? "true" : "false"}
            {...register("email")}
          />
          {errors.email && (
            <p role="alert" className="text-sm text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder={t.auth.passwordPlaceholder}
            aria-invalid={errors.password ? "true" : "false"}
            {...register("password")}
          />
          {errors.password && (
            <p role="alert" className="text-sm text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        {serverError && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {serverError}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t.auth.signingUp : t.auth.signUp}
        </Button>
      </form>
    </div>
  );
}

/** Inline Google logo SVG — avoids external image dependency */
function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
        fill="#4285F4"
      />
      <path
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
        fill="#34A853"
      />
      <path
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
        fill="#FBBC05"
      />
      <path
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
        fill="#EA4335"
      />
    </svg>
  );
}
