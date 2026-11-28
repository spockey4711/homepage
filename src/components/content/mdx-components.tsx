import type { MDXComponents } from "mdx/types";
import type { ReactNode } from "react";

import { isPlaceholder } from "@/lib/content/placeholder";

function textOf(node: ReactNode): string | null {
  if (typeof node === "string") return node;
  if (Array.isArray(node) && node.every((n) => typeof n === "string")) return node.join("");
  return null;
}

/** A paragraph that is only "[...]" is a placeholder for Yannik's text: shown marked. */
function Paragraph({ children }: { children?: ReactNode }) {
  const text = textOf(children);
  if (text !== null && isPlaceholder(text)) {
    return <p className="ph ph-block">{text}</p>;
  }
  return <p>{children}</p>;
}

export const mdxComponents: MDXComponents = {
  p: Paragraph,
};
