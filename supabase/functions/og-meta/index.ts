// Public OG meta function for social media link previews.
// Returns HTML with proper Open Graph tags for crawlers, redirects real browsers to /post/<slug>.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const SITE_NAME_EN = "Swaida News Agency";
const SITE_NAME_AR = "وكالة أنباء السويداء";
const SITE_DESC_EN = "Swaida News Agency - Your source for news from Suwayda";
const SITE_DESC_AR = "وكالة أنباء السويداء - مصدرك للأخبار من السويداء";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(opts: {
  title: string;
  description: string;
  image: string;
  url: string;
  redirectUrl: string;
  locale: "en_US" | "ar_AR";
  type: "article" | "website";
  publishedAt?: string | null;
  author?: string | null;
  category?: string | null;
}): string {
  const t = escapeHtml(opts.title);
  const d = escapeHtml(opts.description);
  const img = escapeHtml(opts.image);
  const url = escapeHtml(opts.url);
  const redirect = escapeHtml(opts.redirectUrl);
  const articleMeta =
    opts.type === "article"
      ? `
    ${opts.publishedAt ? `<meta property="article:published_time" content="${escapeHtml(opts.publishedAt)}" />` : ""}
    ${opts.author ? `<meta property="article:author" content="${escapeHtml(opts.author)}" />` : ""}
    ${opts.category ? `<meta property="article:section" content="${escapeHtml(opts.category)}" />` : ""}`
      : "";

  return `<!doctype html>
<html lang="${opts.locale === "ar_AR" ? "ar" : "en"}" dir="${opts.locale === "ar_AR" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${redirect}" />

<meta property="og:type" content="${opts.type}" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:image" content="${img}" />
<meta property="og:image:secure_url" content="${img}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${url}" />
<meta property="og:site_name" content="${escapeHtml(opts.locale === "ar_AR" ? SITE_NAME_AR : SITE_NAME_EN)}" />
<meta property="og:locale" content="${opts.locale}" />
${articleMeta}

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${img}" />

<meta http-equiv="refresh" content="0; url=${redirect}" />
<script>window.location.replace(${JSON.stringify(opts.redirectUrl)});</script>
<style>body{font-family:system-ui,sans-serif;padding:40px;text-align:center;color:#333}a{color:#8b1a2a}</style>
</head>
<body>
<h1>${t}</h1>
<p>${d}</p>
<p><a href="${redirect}">Continue to article →</a></p>
</body>
</html>`;
}

Deno.serve(async (req: Request) => {
  try {
    const url = new URL(req.url);
    // Accept slug from query (?slug=...) or trailing path (/og-meta/<slug>)
    let slug = url.searchParams.get("slug") || "";
    if (!slug) {
      const parts = url.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("og-meta");
      if (idx >= 0 && parts.length > idx + 1) {
        slug = decodeURIComponent(parts.slice(idx + 1).join("/"));
      }
    }
    slug = decodeURIComponent(slug).replace(/^\/+/, "");

    // Always redirect real users to the canonical public domain regardless
    // of which host the crawler used to reach this function.
    const siteOrigin = "https://swaidanews.com";

    if (!slug) {
      const html = buildHtml({
        title: SITE_NAME_EN,
        description: SITE_DESC_EN,
        image: `${siteOrigin}/favicon.png`,
        url: siteOrigin,
        redirectUrl: siteOrigin,
        locale: "en_US",
        type: "website",
      });
      return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: post } = await supabase
      .from("posts")
      .select("id, slug, title_en, title_ar, excerpt_en, excerpt_ar, featured_image_path, gallery_cover_image_path, published_at, category:categories(name_en, name_ar), author:profiles(display_name)")
      .or(`slug.eq.${slug},slug.eq./${slug}`)
      .eq("status", "published")
      .maybeSingle();

    const redirectUrl = `${siteOrigin}/post/${encodeURIComponent(slug)}`;

    if (!post) {
      const html = buildHtml({
        title: SITE_NAME_EN,
        description: SITE_DESC_EN,
        image: `${siteOrigin}/favicon.png`,
        url: redirectUrl,
        redirectUrl,
        locale: "en_US",
        type: "website",
      });
      return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    }

    // Prefer Arabic if available, otherwise English
    const hasAr = !!(post.title_ar && post.title_ar.trim());
    const locale: "en_US" | "ar_AR" = hasAr ? "ar_AR" : "en_US";
    const title = hasAr ? post.title_ar! : post.title_en;
    const description = (hasAr ? post.excerpt_ar : post.excerpt_en) || (hasAr ? SITE_DESC_AR : SITE_DESC_EN);

    const imagePath = post.featured_image_path || post.gallery_cover_image_path;
    const image = imagePath
      ? `${SUPABASE_URL}/storage/v1/object/public/public_media/${imagePath}`
      : `${siteOrigin}/favicon.png`;

    const category = post.category
      ? (hasAr ? (post.category as any).name_ar : (post.category as any).name_en)
      : null;
    const author = post.author ? (post.author as any).display_name : null;

    const html = buildHtml({
      title,
      description,
      image,
      url: redirectUrl,
      redirectUrl,
      locale,
      type: "article",
      publishedAt: post.published_at,
      author,
      category,
    });

    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    });
  } catch (err) {
    console.error("og-meta error", err);
    return new Response("Internal error", { status: 500 });
  }
});
