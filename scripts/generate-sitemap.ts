// Runs before `vite dev` and `vite build` (predev/prebuild hooks); writes public/sitemap.xml.

import { writeFileSync } from "fs";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";

const BASE_URL = "https://swaidanews.com";

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || "https://rivewhxpypntdpdgephq.supabase.co";
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJpdmV3aHhweXBudGRwZGdlcGhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyNjM1NDYsImV4cCI6MjA4MTgzOTU0Nn0.kNiPFgDiKqSdIL2wdo2cinTjqmUVLvvoLvMNhe54ups";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const staticEntries: SitemapEntry[] = [
  { path: "/", changefreq: "hourly", priority: "1.0" },
  { path: "/posts", changefreq: "hourly", priority: "0.9" },
  { path: "/categories", changefreq: "daily", priority: "0.8" },
  { path: "/about", changefreq: "monthly", priority: "0.5" },
  { path: "/contact", changefreq: "monthly", priority: "0.5" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
];

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function encodePath(slug: string): string {
  return slug
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function generateSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((e) => {
    const loc = `${BASE_URL}${e.path}`;
    return [
      `  <url>`,
      `    <loc>${xmlEscape(loc)}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
    ``,
  ].join("\n");
}

async function main() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const entries: SitemapEntry[] = [...staticEntries];

  // Published posts
  try {
    const { data: posts, error } = await supabase
      .from("posts")
      .select("slug, updated_at, published_at")
      .eq("status", "published");
    if (error) throw error;
    for (const p of posts || []) {
      if (!p.slug) continue;
      const slug = String(p.slug).replace(/^\/+/, "");
      entries.push({
        path: `/post/${encodePath(slug)}`,
        lastmod: (p.updated_at || p.published_at || "").slice(0, 10) || undefined,
        changefreq: "weekly",
        priority: "0.7",
      });
    }
  } catch (e) {
    console.warn("sitemap: failed to fetch posts", e);
  }

  // Categories
  try {
    const { data: cats, error } = await supabase
      .from("categories")
      .select("slug");
    if (error) throw error;
    for (const c of cats || []) {
      if (!c.slug) continue;
      entries.push({
        path: `/categories/${encodePath(String(c.slug))}`,
        changefreq: "daily",
        priority: "0.6",
      });
    }
  } catch (e) {
    console.warn("sitemap: failed to fetch categories", e);
  }

  // Published custom pages
  try {
    const { data: pages, error } = await supabase
      .from("pages")
      .select("slug, updated_at");
    if (error) throw error;
    for (const pg of pages || []) {
      if (!pg.slug) continue;
      const slug = String(pg.slug);
      if (["about", "contact", "privacy", "terms"].includes(slug)) continue;
      entries.push({
        path: `/page/${encodePath(slug)}`,
        lastmod: (pg.updated_at || "").slice(0, 10) || undefined,
        changefreq: "monthly",
        priority: "0.4",
      });
    }
  } catch (e) {
    console.warn("sitemap: failed to fetch pages", e);
  }

  const xml = generateSitemap(entries);
  writeFileSync(resolve("public/sitemap.xml"), xml);
  console.log(`sitemap.xml written (${entries.length} entries)`);
}

main().catch((err) => {
  console.error("sitemap generation failed:", err);
  // Still write a minimal sitemap so the build doesn't fail.
  const xml = generateSitemap(staticEntries);
  writeFileSync(resolve("public/sitemap.xml"), xml);
  process.exit(0);
});
