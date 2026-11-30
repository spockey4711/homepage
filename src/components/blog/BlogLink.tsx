import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A link between blog pages. In the window it navigates client-side, so the next
 * page opens in the window too (intercepted route, docs/adr/0001) and replaces the
 * current history entry: Back always leads to what was under the window. The full
 * page links plainly: a client-side link would open the target as a window over it.
 */
export function BlogLink({
  href,
  inWindow,
  className,
  rel,
  children,
}: {
  href: string;
  inWindow: boolean;
  className?: string;
  rel?: string;
  children: ReactNode;
}) {
  return inWindow ? (
    <Link href={href} replace scroll={false} className={className} rel={rel}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className} rel={rel}>
      {children}
    </a>
  );
}
