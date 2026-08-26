"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { resetPassword } from "@/lib/auth/client";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "./password-input";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm-password") ?? "");

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await resetPassword({
        newPassword: password,
        token,
      });

      if (error) {
        toast.error(
          error.message ?? "This reset link is invalid or has expired",
        );
        return;
      }

      toast.success("Password updated. You can sign in now.");
      router.replace("/sign-in");
    } catch {
      toast.error("Unable to reset your password. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div>
        <PageTitle className="text-4xl leading-[1.08] text-balance sm:text-[44px]">
          New password
        </PageTitle>
        <PageSummary>Choose a password with at least 8 characters.</PageSummary>
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="password">New password</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            disabled={isLoading}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
          <PasswordInput
            id="confirm-password"
            name="confirm-password"
            autoComplete="new-password"
            placeholder="Repeat your new password"
            minLength={8}
            required
            disabled={isLoading}
          />
        </Field>

        <Field className="mt-1.5">
          <Button
            type="submit"
            size="lg"
            className="h-12 w-full"
            disabled={isLoading}
            aria-busy={isLoading}
          >
            Update password
            {isLoading ? (
              <Spinner />
            ) : (
              <ArrowRightIcon weight="bold" data-icon="inline-end" />
            )}
          </Button>
        </Field>

        <FieldDescription className="text-center">
          Link expired?{" "}
          <Link href="/forgot-password" className="font-medium text-foreground">
            Request a new link
          </Link>
        </FieldDescription>
      </FieldGroup>
    </form>
  );
}
