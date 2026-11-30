import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Analytics } from "@/components/os/Analytics";
import { umamiConfig } from "@/lib/analytics/umami";

const SRC = "https://analytics.yannikwuenker.de/script.js";
const ID = "0e0d1c2b-3a4f-5e6d-7c8b-9a0b1c2d3e4f";

afterEach(() => vi.unstubAllEnvs());

describe("umamiConfig", () => {
  it("is off without the two values", () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", "");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "");
    expect(umamiConfig()).toBeNull();
  });

  it("is off with only one of them, or a blank one", () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", SRC);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "  ");
    expect(umamiConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", "");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    expect(umamiConfig()).toBeNull();
  });

  it("is on with both, trimmed", () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", ` ${SRC} `);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ` ${ID} `);
    expect(umamiConfig()).toEqual({ src: SRC, websiteId: ID });
  });
});

describe("Analytics", () => {
  it("renders nothing while analytics is off", () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", "");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "");
    const { container } = render(<Analytics />);
    expect(container.innerHTML).toBe("");
  });

  it("renders the deferred Umami tag when configured", () => {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_SRC", SRC);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    const { container } = render(<Analytics />);
    const script = container.querySelector("script")!;
    expect(script.getAttribute("src")).toBe(SRC);
    expect(script.getAttribute("data-website-id")).toBe(ID);
    expect(script.hasAttribute("defer")).toBe(true);
    // Only the public host counts, never beta.yannikwuenker.de.
    expect(script.getAttribute("data-domains")).toBe("yannikwuenker.de");
  });
});
