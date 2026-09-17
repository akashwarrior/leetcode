"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRightIcon,
  GearIcon,
  ListIcon,
  ShieldIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import type { SessionUser } from "@/lib/auth";
import { signOut, useSession } from "@/lib/auth/client";
import { Brand } from "@/components/shared/brand";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "cn";
import { CommandSearch } from "./command-search";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function UserMenu({ user }: { user: SessionUser }) {
  const router = useRouter();
  const isAdmin = user.role === "ADMIN";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Account menu"
            className="rounded-full"
          />
        }
      >
        <Avatar>
          {user.image && <AvatarImage src={user.image} alt={user.name} />}
          <AvatarFallback className="bg-primary font-semibold text-primary-foreground">
            {getInitials(user.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="grid">
            <span className="truncate font-medium text-foreground">
              {user.name}
            </span>
            <span className="truncate">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href={`/u/${user.username}`} />}>
            <UserIcon />
            <span>Profile</span>
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/settings" />}>
            <GearIcon />
            <span>Settings</span>
          </DropdownMenuItem>
          {isAdmin && (
            <DropdownMenuItem render={<Link href="/admin" />}>
              <ShieldIcon />
              <span>Admin</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={async () => {
            await signOut();
            router.push("/");
            router.refresh();
          }}
          variant="destructive"
        >
          <SignOutIcon />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader({
  initialUser,
}: {
  initialUser: SessionUser | null;
}) {
  const pathname = usePathname();
  const { data: liveSession, isPending } = useSession();
  const user = isPending ? initialUser : liveSession?.user;
  const navItems = [
    ...(user ? [{ href: "/", label: "Dashboard" }] : []),
    { href: "/problems", label: "Problems" },
    ...(!user
      ? [
          { href: "/#warmup", label: "Warm-up" },
          { href: "/#library", label: "Topics" },
        ]
      : []),
    { href: "/contests", label: "Contests" },
    ...(user?.role === "ADMIN" ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  const isCurrent = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-50 bg-background text-sm font-medium">
      <div className="app-width flex h-18 items-center gap-4 border-b md:h-21.5 md:gap-8 lg:gap-14">
        <Link href="/" className="shrink-0">
          <Brand />
        </Link>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-4 md:flex lg:gap-8"
        >
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className="py-2 whitespace-nowrap transition-colors hover:text-muted-foreground aria-[current=page]:underline aria-[current=page]:decoration-primary aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-7"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <CommandSearch isAuthenticated={Boolean(user)} />
          <ThemeToggle />
          {user ? (
            <>
              <NotificationBell userId={user.id} />
              <UserMenu user={user} />
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="lg"
                className="hidden md:inline-flex"
                nativeButton={false}
                render={<Link href="/sign-in" />}
              >
                Sign in
              </Button>
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/sign-up" />}
              >
                Get started
                <ArrowUpRightIcon weight="bold" className="max-sm:hidden" />
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open menu"
                />
              }
            >
              <ListIcon className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {navItems.map(({ href, label }) => (
                <DropdownMenuItem
                  key={href}
                  render={<Link href={href} />}
                  className={cn(isCurrent(href) && "text-primary")}
                >
                  {label}
                </DropdownMenuItem>
              ))}
              {!user && (
                <DropdownMenuItem render={<Link href="/sign-in" />}>
                  Sign in
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
