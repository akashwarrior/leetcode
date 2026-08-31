"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CameraIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import type { SessionUser } from "@/lib/auth";
import { notifySessionUpdated, updateUser } from "@/lib/auth/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

const MAX_AVATAR_BYTES = 1_400_000;
const MAX_AVATAR_DATA_URL_LENGTH = 2_000_000;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function ProfileSettingsTab({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [githubUrl, setGithubUrl] = useState(user.githubUrl ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.image ?? null);

  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  async function handleSave(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !username.trim()) {
      toast.error("Name and username cannot be empty.");
      return;
    }

    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
      toast.error(
        "Username must be 3–24 characters using only letters, numbers, and underscores.",
      );
      return;
    }

    const normalizedGithubUrl = githubUrl.trim().replace(/\/+$/, "");
    if (
      normalizedGithubUrl &&
      !/^https:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+$/.test(
        normalizedGithubUrl,
      )
    ) {
      toast.error("Enter a valid GitHub profile URL.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await updateUser({
        name: name.trim(),
        username: normalizedUsername,
        githubUrl: normalizedGithubUrl,
        image: avatarUrl,
      });

      if (error) {
        toast.error(error.message || "Failed to update profile");
        return;
      }

      notifySessionUpdated();
      router.refresh();
      setUsername(normalizedUsername);
      setGithubUrl(normalizedGithubUrl);
      setSaved(true);
      toast.success("Profile updated successfully");
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSaved(false), 2000);
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  }

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast.error("Choose a GIF, JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Image must be 1.4MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        toast.error("Image must be 1.4MB or smaller.");
        return;
      }
      setAvatarUrl(dataUrl);
    };
    reader.onerror = () => toast.error("Failed to read image file.");
    reader.readAsDataURL(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <form onSubmit={handleSave}>
      <FieldGroup>
        <div className="flex items-center gap-5 border-b pb-6">
          <div className="relative shrink-0">
            <Avatar className="size-18 rounded-lg after:rounded-lg">
              {avatarUrl && (
                <AvatarImage
                  src={avatarUrl}
                  alt="Avatar"
                  className="rounded-lg"
                />
              )}
              <AvatarFallback className="rounded-lg bg-primary text-2xl font-semibold text-primary-foreground">
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -right-1.5 -bottom-1.5 flex gap-1">
              <Button
                type="button"
                size="icon"
                disabled={saving}
                aria-label="Upload avatar"
                className="ring-2 ring-background"
                onClick={() => fileInputRef.current?.click()}
              >
                <CameraIcon />
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  disabled={saving}
                  aria-label="Remove avatar"
                  className="ring-2 ring-background"
                  onClick={() => setAvatarUrl(null)}
                >
                  <XIcon />
                </Button>
              )}
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/gif,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleAvatarChange}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              @{user.username}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, WebP or GIF. Max 1.4MB.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="settings-name">Full name</FieldLabel>
            <Input
              id="settings-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
              disabled={saving}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-username">Username</FieldLabel>
            <Input
              id="settings-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              required
              disabled={saving}
            />
          </Field>
          <Field className="sm:col-span-2" data-disabled>
            <FieldLabel htmlFor="settings-email">Email address</FieldLabel>
            <Input
              id="settings-email"
              value={user.email}
              type="email"
              disabled
            />
            <FieldDescription>
              Email addresses cannot be changed directly.
            </FieldDescription>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="settings-github">GitHub URL</FieldLabel>
            <Input
              id="settings-github"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/your-profile"
              disabled={saving}
            />
          </Field>
        </div>

        <Field orientation="horizontal" className="justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? <Spinner /> : saved ? <CheckIcon /> : null}
            {saved ? "Saved" : "Save changes"}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
