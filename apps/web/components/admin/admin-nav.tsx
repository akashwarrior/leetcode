"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const sections = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/problems", label: "Problems" },
  { href: "/admin/contests", label: "Contests" },
];

export function AdminNav() {
  const pathname = usePathname();
  const current =
    sections.findLast(
      ({ href }) => pathname === href || pathname.startsWith(href + "/"),
    )?.href ?? "/admin";
  return (
    <Tabs value={current} className="mb-7.5">
      <TabsList aria-label="Administration" className="max-sm:w-full">
        {sections.map(({ href, label }) => (
          <TabsTrigger
            key={href}
            value={href}
            nativeButton={false}
            render={<Link href={href} />}
            className="px-4"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
