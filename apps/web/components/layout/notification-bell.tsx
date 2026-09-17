"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import useSWR from "swr";
import { BellIcon, CheckIcon } from "@phosphor-icons/react";
import { apiFetch } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

type NotificationsPayload = {
  items: NotificationItem[];
  unreadCount: number;
};

export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { data, mutate } = useSWR<NotificationsPayload>(
    ["/api/notifications", userId],
    ([url]) => apiFetch<NotificationsPayload>(url),
    {
      refreshInterval: 60_000,
      revalidateOnFocus: true,
    },
  );

  const notifications = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  async function markAllRead() {
    try {
      await apiFetch("/api/notifications", { method: "PATCH" });
      await mutate();
    } catch {
      toast.error("Could not mark notifications as read.");
    }
  }

  async function openNotification(item: NotificationItem) {
    setOpen(false);

    if (!item.read) {
      void apiFetch(`/api/notifications/${item.id}`, { method: "PATCH" })
        .then(() => mutate())
        .catch(() => toast.error("Could not mark notification as read."));
    }

    if (item.href) {
      router.push(item.href);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void mutate();
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={
              unreadCount > 0
                ? `${unreadCount} unread notifications`
                : "Notifications"
            }
            className="relative"
          />
        }
      >
        <BellIcon className="size-4.5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex size-2 rounded-full bg-destructive" />
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 max-w-[91vw] gap-0 p-0"
      >
        <PopoverHeader className="flex-row items-center justify-between border-b px-3 py-2">
          <PopoverTitle>Notifications</PopoverTitle>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => void markAllRead()}
            >
              <CheckIcon />
              Mark all read
            </Button>
          )}
        </PopoverHeader>

        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <Empty className="py-8">
              <EmptyDescription>You&apos;re all caught up.</EmptyDescription>
            </Empty>
          ) : (
            <ItemGroup className="gap-0 p-1">
              {notifications.map((item) => (
                <Item
                  key={item.id}
                  size="sm"
                  render={
                    <button
                      type="button"
                      onClick={() => void openNotification(item)}
                    />
                  }
                  className="text-left hover:bg-muted"
                >
                  <ItemContent>
                    <ItemTitle
                      className={cn(item.read && "text-muted-foreground")}
                    >
                      {item.title}
                    </ItemTitle>
                    {item.body && (
                      <ItemDescription>{item.body}</ItemDescription>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {timeAgo(item.createdAt)}
                    </span>
                  </ItemContent>
                  {!item.read && (
                    <span className="size-2 self-start rounded-full bg-primary" />
                  )}
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
