"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Bench" },
  { href: "/check", label: "Check" },
  { href: "/lab", label: "Lab" },
  { href: "/arena", label: "Arena" },
  { href: "/method", label: "Method" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <>
      {LINKS.map((l) => {
        const on =
          l.href === "/"
            ? path === "/" || path.startsWith("/sites")
            : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className="inline-flex min-h-11 items-center max-sm:text-base no-underline decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline"
          >
            {l.label}
          </Link>
        );
      })}
      <Link
        href="/ask"
        aria-current={path.startsWith("/ask") ? "page" : undefined}
        className="btn max-sm:px-3"
      >
        Ask<span className="max-sm:sr-only"> Petri</span>
      </Link>
    </>
  );
}
