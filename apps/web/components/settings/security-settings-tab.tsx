"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EnvelopeSimpleIcon, GlobeIcon, KeyIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import type { SessionUser } from "@/lib/auth";
import {
  changePassword,
  deleteUser,
  revokeOtherSessions,
  sendVerificationEmail,
  signOut,
} from "@/lib/auth/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";

type BusyAction = "password" | "verify" | "sessions" | "delete" | null;

const PASSWORD_FIELDS = [
  {
    name: "currentPassword",
    label: "Current password",
    autoComplete: "current-password",
  },
  {
    name: "newPassword",
    label: "New password",
    autoComplete: "new-password",
    minLength: 8,
  },
  {
    name: "confirmPassword",
    label: "Confirm new password",
    autoComplete: "new-password",
  },
] as const;

export function SecuritySettingsTab({ user }: { user: SessionUser }) {
  const router = useRouter();

  const [busy, setBusy] = useState<BusyAction>(null);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  async function handleUpdatePassword(
    event: React.SubmitEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setBusy("password");
    try {
      const { error } = await changePassword({
        newPassword,
        currentPassword,
        revokeOtherSessions: true,
      });

      if (error) {
        toast.error(error.message || "Failed to update password");
        return;
      }

      toast.success("Password updated successfully");
      form.reset();
      setShowPasswordForm(false);
    } catch {
      toast.error("Failed to update password");
    } finally {
      setBusy(null);
    }
  }

  async function handleResendVerification() {
    setBusy("verify");
    try {
      const { error } = await sendVerificationEmail({
        email: user.email,
        callbackURL: "/settings",
      });

      if (error) {
        toast.error(error.message || "Failed to send verification email");
        return;
      }

      toast.success("Verification email sent");
    } catch {
      toast.error("Failed to send verification email");
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOutAll() {
    setBusy("sessions");
    try {
      const { error } = await revokeOtherSessions();

      if (error) {
        toast.error(error.message || "Failed to revoke sessions");
        return;
      }

      setSignOutAllOpen(false);
      toast.success("All other sessions signed out");
    } catch {
      toast.error("Failed to revoke sessions");
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmation !== "DELETE") {
      toast.error("Type DELETE to confirm account deletion");
      return;
    }

    setBusy("delete");
    try {
      const { error } = await deleteUser({
        callbackURL: "/",
        ...(deletePassword ? { password: deletePassword } : {}),
      });

      if (error) {
        toast.error(error.message || "Failed to delete account");
        return;
      }

      toast.success("Account deleted");
      await signOut().catch(() => {});
      setDeleteDialogOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      toast.error("Failed to delete account");
    } finally {
      setBusy(null);
    }
  }

  return (
    <ItemGroup className="gap-0 divide-y">
      {!user.emailVerified && (
        <Item className="px-0 py-6 first:pt-0">
          <ItemContent>
            <ItemTitle className="text-warning">Email not verified</ItemTitle>
            <ItemDescription className="wrap-anywhere">
              Confirm {user.email} to secure your account and enable password
              recovery
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button
              variant="outline"
              disabled={busy === "verify"}
              onClick={() => void handleResendVerification()}
            >
              {busy === "verify" ? <Spinner /> : <EnvelopeSimpleIcon />}
              Resend email
            </Button>
          </ItemActions>
        </Item>
      )}

      <Item className="flex-wrap px-0 py-6 first:pt-0">
        <ItemContent>
          <ItemTitle>Password</ItemTitle>
          <ItemDescription>
            Secure your account by keeping your password updated
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            variant="outline"
            onClick={() => setShowPasswordForm((prev) => !prev)}
          >
            <KeyIcon />
            {showPasswordForm ? "Close" : "Change"}
          </Button>
        </ItemActions>
        {showPasswordForm && (
          <form
            onSubmit={handleUpdatePassword}
            className="basis-full rounded-lg border bg-muted/30 p-4"
          >
            <FieldGroup className="gap-4">
              {PASSWORD_FIELDS.map((field) => (
                <Field key={field.name}>
                  <FieldLabel htmlFor={`settings-${field.name}`}>
                    {field.label}
                  </FieldLabel>
                  <Input
                    id={`settings-${field.name}`}
                    name={field.name}
                    type="password"
                    autoComplete={field.autoComplete}
                    required
                    minLength={
                      "minLength" in field ? field.minLength : undefined
                    }
                    disabled={busy === "password"}
                  />
                </Field>
              ))}
              <Field orientation="horizontal" className="justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy === "password"}
                  onClick={() => setShowPasswordForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy === "password"}>
                  {busy === "password" && <Spinner />}
                  Update password
                </Button>
              </Field>
            </FieldGroup>
          </form>
        )}
      </Item>

      <Item className="px-0 py-6">
        <ItemContent>
          <ItemTitle>Active sessions</ItemTitle>
          <ItemDescription>
            Sign out all other active devices except this one
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <AlertDialog open={signOutAllOpen} onOpenChange={setSignOutAllOpen}>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              <GlobeIcon />
              Sign out all
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Sign out other devices?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will sign you out everywhere except this browser session.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busy === "sessions"}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={busy === "sessions"}
                  onClick={() => void handleSignOutAll()}
                >
                  {busy === "sessions" && <Spinner />}
                  Sign out all
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </ItemActions>
      </Item>

      <Item className="px-0 py-6">
        <ItemContent>
          <ItemTitle className="text-destructive">Delete account</ItemTitle>
          <ItemDescription>
            Permanently delete your account, submissions, and all data
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <AlertDialog
            open={deleteDialogOpen}
            onOpenChange={(next) => {
              setDeleteDialogOpen(next);
              if (!next) {
                setDeleteConfirmation("");
                setDeletePassword("");
              }
            }}
          >
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Delete
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  Type <span className="font-mono font-semibold">DELETE</span>{" "}
                  to permanently remove your account, submissions, and contest
                  history. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <FieldGroup className="gap-2">
                <Input
                  aria-label="Type DELETE to confirm"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="DELETE"
                  disabled={busy === "delete"}
                />
                <Input
                  aria-label="Password"
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Password (leave empty if you signed in with Google)"
                  disabled={busy === "delete"}
                />
              </FieldGroup>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busy === "delete"}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={
                    busy === "delete" || deleteConfirmation !== "DELETE"
                  }
                  onClick={() => void handleDeleteAccount()}
                >
                  {busy === "delete" && <Spinner />}
                  Delete account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </ItemActions>
      </Item>
    </ItemGroup>
  );
}
