import { Desktops } from "@/components/desktop/Desktops";
import { DEFAULT_ROLE } from "@/content/rollen";
import { homeJsonLd, jsonLdHtml } from "@/lib/seo/json-ld";

export default function Home() {
  return (
    <>
      {/* Person and WebSite for search engines; only on the indexed home page. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(homeJsonLd) }}
      />
      <Desktops roleId={DEFAULT_ROLE} />
    </>
  );
}
