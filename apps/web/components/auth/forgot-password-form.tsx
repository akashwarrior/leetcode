"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { requestPasswordReset } from "@/lib/auth/client";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await requestPasswordReset({
        email: email.trim(),
        redirectTo: "/reset-password",
      });

      if (error) {
        toast.error(error.message ?? "Unable to send the reset email");
      } else {
        setIsSent(true);
      }
    } catch {
      toast.error("Unable to send the reset email. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  if (isSent) {
    return (
      <div role="status" className="flex flex-col gap-8">
        <div>
          <PageTitle className="text-4xl leading-[1.08] text-balance sm:text-[44px]">
            Check your inbox
          </PageTitle>
          <PageSummary className="wrap-anywhere">
            If there’s an account for{" "}
            <strong className="font-medium text-foreground">{email}</strong>,
            we’ve sent a link to reset your password.
          </PageSummary>
        </div>

        <FieldGroup>
          <Field>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-12 w-full"
              onClick={() => setIsSent(false)}
            >
              Try a different email
            </Button>
          </Field>

          <FieldDescription className="text-center">
            <Link href="/sign-in" className="font-medium text-foreground">
              Back to sign in
            </Link>
          </FieldDescription>
        </FieldGroup>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div>
        <PageTitle className="text-4xl leading-[1.08] text-balance after:content-['?'] sm:text-[44px]">
          Forgot password
        </PageTitle>
        <PageSummary>
          Enter your account email and we’ll send you a link to reset your
          password.
        </PageSummary>
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12"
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
            Send reset link
            {isLoading ? (
              <Spinner />
            ) : (
              <ArrowRightIcon weight="bold" data-icon="inline-end" />
            )}
          </Button>
        </Field>

        <FieldDescription className="text-center">
          <Link href="/sign-in" className="font-medium text-foreground">
            Back to sign in
          </Link>
        </FieldDescription>
      </FieldGroup>
    </form>
  );
}
