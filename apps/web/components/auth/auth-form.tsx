"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, GoogleLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { signIn, signUp } from "@/lib/auth/client";
import { brandName } from "@/lib/brand";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "./password-input";

const GOOGLE_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";
  const [loading, setLoading] = useState<"credentials" | "google" | null>(null);

  const busy = loading !== null;

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    if (isSignUp) {
      if (!name) {
        toast.error("Name cannot be empty");
        return;
      }
      if (password.length < 8) {
        toast.error("Password must be at least 8 characters");
        return;
      }
    }

    setLoading("credentials");
    try {
      const { error, data } = isSignUp
        ? await signUp.email({ name, email, password })
        : await signIn.email({ email, password });

      if (error) {
        toast.error(
          error.message ??
            (isSignUp
              ? "Failed to create account"
              : "Invalid email or password"),
        );
        return;
      }

      if (data?.user) {
        router.replace("/");
        router.refresh();
      }
    } catch {
      toast.error(
        isSignUp
          ? "Unable to create an account. Please try again."
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setLoading(null);
    }
  }

  async function handleGoogleSignIn() {
    setLoading("google");
    try {
      const { error } = await signIn.social({
        provider: "google",
        callbackURL: "/",
      });

      if (error) {
        toast.error(error.message ?? "Google sign-in failed");
      }
    } catch {
      toast.error("Google sign-in failed");
    } finally {
      setLoading(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div>
        <PageTitle className="text-4xl leading-[1.08] text-balance sm:text-[44px]">
          {isSignUp ? "Create an account" : "Welcome back"}
        </PageTitle>
        <PageSummary>
          {isSignUp
            ? "Save your solutions and track your progress."
            : `Sign in to your ${brandName} account.`}
        </PageSummary>
      </div>

      <FieldGroup>
        {GOOGLE_AUTH_ENABLED && (
          <>
            <Field>
              <Button
                variant="outline"
                size="lg"
                className="h-12 w-full"
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
              >
                {loading === "google" ? (
                  <Spinner />
                ) : (
                  <GoogleLogoIcon weight="bold" />
                )}
                Continue with Google
              </Button>
            </Field>
            <FieldSeparator>or</FieldSeparator>
          </>
        )}

        {isSignUp && (
          <Field>
            <FieldLabel htmlFor="name">Full name</FieldLabel>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder="Your name"
              className="h-12"
              required
              disabled={busy}
            />
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-12"
            required
            disabled={busy}
          />
        </Field>

        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            {!isSignUp && (
              <Link
                href="/forgot-password"
                className="text-[13px] text-muted-foreground transition-colors hover:text-primary"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            placeholder={
              isSignUp ? "At least 8 characters" : "Enter your password"
            }
            minLength={isSignUp ? 8 : undefined}
            required
            disabled={busy}
          />
        </Field>

        <Field className="mt-1.5">
          <Button
            type="submit"
            size="lg"
            className="h-12 w-full"
            disabled={busy}
            aria-busy={loading === "credentials"}
          >
            {isSignUp ? "Create account" : "Sign in"}
            {loading === "credentials" ? (
              <Spinner />
            ) : (
              <ArrowRightIcon weight="bold" data-icon="inline-end" />
            )}
          </Button>
        </Field>

        <FieldDescription className="text-center">
          {isSignUp ? (
            <>
              Already have an account?{" "}
              <Link href="/sign-in" className="font-medium text-foreground">
                Sign in
              </Link>
            </>
          ) : (
            <>
              Don’t have an account?{" "}
              <Link href="/sign-up" className="font-medium text-foreground">
                Sign up
              </Link>
            </>
          )}
        </FieldDescription>
      </FieldGroup>
    </form>
  );
}
