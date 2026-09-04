"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircleIcon, TrophyIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth/client";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function ContestRegistrationButton({
  contestSlug,
  contestTitle,
  initialRegistered,
  size = "default",
  className,
}: {
  contestSlug: string;
  contestTitle: string;
  initialRegistered: boolean;
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  const { data: session, isPending: sessionPending } = useSession();
  const router = useRouter();
  const [override, setOverride] = useState<{
    base: boolean;
    value: boolean;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const registered =
    override?.base === initialRegistered ? override.value : initialRegistered;

  async function handleClick() {
    if (sessionPending) return;

    if (!session?.user) {
      toast.error("Sign in to register for contests");
      router.push("/sign-in");
      return;
    }

    setPending(true);
    try {
      await apiFetch(`/api/contests/${contestSlug}/participation`, {
        method: registered ? "DELETE" : "PUT",
      });

      const nextRegistered = !registered;
      setOverride({ base: initialRegistered, value: nextRegistered });
      toast.success(
        nextRegistered
          ? `Registered for ${contestTitle}`
          : "Registration cancelled",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update registration",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant={registered ? "outline" : "default"}
      size={size}
      onClick={() => void handleClick()}
      disabled={pending}
      className={className}
    >
      {pending ? (
        <Spinner />
      ) : registered ? (
        <CheckCircleIcon />
      ) : (
        <TrophyIcon />
      )}
      {registered ? "Registered" : "Register"}
    </Button>
  );
}
