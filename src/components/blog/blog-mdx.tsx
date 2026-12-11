import type { MDXComponents } from "mdx/types";
import Image from "next/image";
import {
  isValidElement,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";

import { mdxComponents } from "@/components/content/mdx-components";
import { blogImage } from "@/content/blog";
import { isPlaceholder } from "@/lib/content/placeholder";
import { SHELL_MEDIA } from "@/shells/config";

/** Pictures run across text and margin column on the desktop (about 900 px). */
const FIGURE_SIZES = `${SHELL_MEDIA.desktop} 900px, 100vw`;

/** A heading whose whole text is "[...]" gets the placeholder marker inside it. */
function heading(Tag: "h2" | "h3" | "h4" | "h5") {
  function Heading({ children, id }: { children?: ReactNode; id?: string }) {
    return (
      <Tag id={id}>
        {typeof children === "string" && isPlaceholder(children) ? (
          <span className="ph">{children}</span>
        ) : (
          children
        )}
      </Tag>
    );
  }
  return Heading;
}

/** A caption that is only "[...]" gets the placeholder marker, like a heading. */
function Figcaption({ children }: { children?: ReactNode }) {
  return (
    <figcaption>
      {typeof children === "string" && isPlaceholder(children) ? (
        <span className="ph">{children}</span>
      ) : (
        children
      )}
    </figcaption>
  );
}

/** `![Alt](name "Unterschrift")`: a picture from src/content/blog.ts by its name. */
function BlogImage({ src, alt }: ComponentProps<"img">) {
  const image = typeof src === "string" ? blogImage(src) : null;
  if (!image) {
    throw new Error(
      `Blog: unknown picture "${String(src)}", add it to src/content/blog.ts`,
    );
  }
  return <Image src={image} alt={alt ?? ""} sizes={FIGURE_SIZES} />;
}

/** The language of a fenced block, from the class rehype-highlight leaves on <code>. */
function languageOf(children: ReactNode): string | null {
  if (!isValidElement(children)) return null;
  const className = (children as ReactElement<{ className?: string }>).props
    .className;
  return className?.match(/language-([\w-]+)/)?.[1] ?? null;
}

const LANGUAGE_NAMES: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  jsx: "JSX",
  css: "CSS",
  html: "HTML",
  json: "JSON",
  bash: "Shell",
  sh: "Shell",
  shell: "Shell",
  py: "Python",
  python: "Python",
  swift: "Swift",
  yaml: "YAML",
  yml: "YAML",
  sql: "SQL",
  md: "Markdown",
  mdx: "MDX",
};

/**
 * A code block: scrolls sideways instead of wrapping, so it takes focus (keyboard
 * scrolling). The language sits in the corner.
 */
function CodeBlock({ children }: ComponentProps<"pre">) {
  const lang = languageOf(children);
  return (
    <div className="code">
      {lang ? (
        <span className="code-lang" aria-hidden="true">
          {LANGUAGE_NAMES[lang] ?? lang}
        </span>
      ) : null}
      <pre
        tabIndex={0}
        aria-label={lang ? `Code, ${LANGUAGE_NAMES[lang] ?? lang}` : "Code"}
      >
        {children}
      </pre>
    </div>
  );
}

/** Tables scroll sideways on narrow screens instead of squeezing their columns. */
function Table(props: ComponentProps<"table">) {
  return (
    <div className="table" role="region" aria-label="Tabelle" tabIndex={0}>
      <table {...props} />
    </div>
  );
}

/**
 * Components of a post body. `level` is the rank of the post's own sections: 2 on the
 * page (under the h1), 4 in the window (under the bar's h2 and the title's h3).
 */
export function blogComponents(level: 2 | 4): MDXComponents {
  return {
    ...mdxComponents,
    h2: heading(level === 2 ? "h2" : "h4"),
    h3: heading(level === 2 ? "h3" : "h5"),
    figcaption: Figcaption,
    img: BlogImage,
    pre: CodeBlock,
    table: Table,
  };
}
