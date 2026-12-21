"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/auth/actions";

const ITEMS = [
  { href: "/", label: "Home" },
  { href: "/calls", label: "Calls" },
  { href: "/appointments", label: "Appointments" },
  { href: "/messages", label: "Messages" },
  { href: "/settings", label: "Settings" },
];

export function Nav({ businessName }: { businessName: string }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r bg-background p-4 md:flex">
        <p className="truncate text-sm font-semibold">{businessName || "AI Receptionist"}</p>
        <nav className="mt-6 flex flex-1 flex-col gap-1">
          {ITEMS.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={`rounded-md px-3 py-2 text-sm ${active(i.href) ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60"}`}
            >
              {i.label}
            </Link>
          ))}
        </nav>
        <form action={logout}>
          <Button variant="outline" size="sm" className="w-full" type="submit">Log out</Button>
        </form>
      </aside>

      {/* Mobile top bar + bottom tabs */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-3 md:hidden">
        <p className="truncate text-sm font-semibold">{businessName || "AI Receptionist"}</p>
        <form action={logout}>
          <Button variant="ghost" size="sm" type="submit">Log out</Button>
        </form>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background md:hidden">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={`flex-1 px-1 py-3 text-center text-[11px] ${active(i.href) ? "font-semibold text-foreground" : "text-muted-foreground"}`}
          >
            {i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
