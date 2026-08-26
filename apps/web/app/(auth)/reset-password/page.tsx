import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field";

export const metadata: Metadata = {
  title: "Reset password",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string | string[];
    error?: string | string[];
  }>;
}) {
  const { token: rawToken, error: rawError } = await searchParams;
  const token = typeof rawToken === "string" ? rawToken : "";
  const error = typeof rawError === "string" ? rawError : "";

  if (!token || error === "INVALID_TOKEN") {
    return (
      <div className="flex flex-col gap-8">
        <div>
          <PageTitle className="text-4xl leading-[1.08] text-balance sm:text-[44px]">
            Invalid reset link
          </PageTitle>
          <PageSummary>
            Request a new password reset link to continue.
          </PageSummary>
        </div>

        <FieldGroup>
          <Field>
            <Button
              size="lg"
              className="h-12 w-full"
              nativeButton={false}
              render={<Link href="/forgot-password" />}
            >
              Request a new link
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

  return <ResetPasswordForm token={token} />;
}
