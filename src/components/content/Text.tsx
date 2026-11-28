import { isPlaceholder } from "@/lib/content/placeholder";

/** Short text from frontmatter or config; placeholders get the dashed marker. */
export function Text({ children, className }: { children: string; className?: string }) {
  if (isPlaceholder(children)) {
    return <p className={["ph", className].filter(Boolean).join(" ")}>{children}</p>;
  }
  return <p className={className}>{children}</p>;
}
