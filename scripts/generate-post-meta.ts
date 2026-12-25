// Runs after `vite build`; writes static per-article HTML files so social
// crawlers see article-specific Open Graph tags at https://swaidanews.com/post/<slug>.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { dirname, join, resolve } from "path";
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "vite";

const BASE_URL = "https://swaidanews.com";
const SITE_NAME_EN = "Swaida News Agency";
const SITE_NAME_AR = "وكالة أنباء السويداء";
const SITE_DESC_EN = "Swaida News Agency - Your source for news from Suwayda";
const SITE_DESC_AR = "وكالة أنباء السويداء - مصدرك للأخبار من السويداء";
const FALLBACK_IMAGE = `${BASE_URL}/social-preview.png`;

const DIST_DIR = resolve("dist");
const APP_INDEX_PATH = resolve(DIST_DIR, "index.html");

const env = loadEnv(process.env.NODE_ENV || "production", process.cwd(), "VITE_");
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;

type MaybeRelation<T> = T | T[] | null;

interface PublishedPost {
  slug: string | null;
  title_en: string | null;
  title_ar: string | null;
  excerpt_en: string | null;
  excerpt_ar: string | null;
  featured_image_path: string | null;
  gallery_cover_image_path: string | null;
  published_at: string | null;
  updated_at: string | null;
  category: MaybeRelation<{ name_en: string | null; name_ar: string | null }>;
  author: MaybeRelation<{ display_name: string | null }>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ");
}

function normalizeText(value: string | null | undefined, fallback: string): string {
  const cleaned = stripHtml(value || "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

function cleanSlug(value: string | null): string {
  return String(value || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\0/g, "");
}

function encodeSlugPath(slug: string): string {
  return slug
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function postFilePath(slug: string): string {
  const parts = slug
    .split("/")
    .filter(Boolean)
    .map((part) => (part === "." || part === ".." ? "_" : part));

  return join(DIST_DIR, "post", ...parts, "index.html");
}

function firstRelation<T>(value: MaybeRelation<T>): T | null {
  return Array.isArray(value) ? value[0] || null : value;
}

function publicMediaUrl(path: string | null): string {
  if (!path) return FALLBACK_IMAGE;
  if (/^https?:\/\//i.test(path)) return path;

  const encodedPath = path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `${SUPABASE_URL}/storage/v1/object/public/public_media/${encodedPath}`;
}

function removeStaticMeta(html: string): string {
  return html
    .replace(/\s*<title>[\s\S]*?<\/title>/i, "")
    .replace(/\s*<meta\s+name=["']description["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+name=["']author["'][^>]*>/gi, "")
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+property=["']og:[^"']+["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, "");
}

function articleMeta(post: PublishedPost, slug: string): string {
  const hasArabic = Boolean(post.title_ar?.trim());
  const title = normalizeText(hasArabic ? post.title_ar : post.title_en, SITE_NAME_EN);
  const description = normalizeText(
    hasArabic ? post.excerpt_ar : post.excerpt_en,
    hasArabic ? SITE_DESC_AR : SITE_DESC_EN,
  );
  const canonicalUrl = `${BASE_URL}/post/${encodeSlugPath(slug)}`;
  const image = publicMediaUrl(post.featured_image_path || post.gallery_cover_image_path);
  const locale = hasArabic ? "ar_AR" : "en_US";
  const alternateLocale = hasArabic ? "en_US" : "ar_AR";
  const category = firstRelation(post.category);
  const author = firstRelation(post.author);
  const section = normalizeText(
    hasArabic ? category?.name_ar : category?.name_en,
    "",
  );
  const displayTitle = `${title} — ${hasArabic ? SITE_NAME_AR : SITE_NAME_EN}`;

  return [
    `<title>${escapeHtml(displayTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(hasArabic ? SITE_NAME_AR : SITE_NAME_EN)}" />`,
    `<meta property="og:locale" content="${locale}" />`,
    `<meta property="og:locale:alternate" content="${alternateLocale}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:secure_url" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(title)}" />`,
    post.published_at
      ? `<meta property="article:published_time" content="${escapeHtml(post.published_at)}" />`
      : null,
    post.updated_at
      ? `<meta property="article:modified_time" content="${escapeHtml(post.updated_at)}" />`
      : null,
    author?.display_name
      ? `<meta property="article:author" content="${escapeHtml(author.display_name)}" />`
      : null,
    section ? `<meta property="article:section" content="${escapeHtml(section)}" />` : null,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ]
    .filter(Boolean)
    .join("\n    ");
}

function withArticleMeta(appHtml: string, meta: string): string {
  const cleaned = removeStaticMeta(appHtml);
  return cleaned.replace("<head>", `<head>\n    ${meta}`);
}

async function main() {
  if (!existsSync(APP_INDEX_PATH)) {
    console.warn("post meta: dist/index.html not found; skipping article HTML generation");
    return;
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.warn("post meta: missing public backend environment; skipping article HTML generation");
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const { data: posts, error } = await supabase
    .from("posts")
    .select(
      "slug, title_en, title_ar, excerpt_en, excerpt_ar, featured_image_path, gallery_cover_image_path, published_at, updated_at, category:categories(name_en, name_ar), author:profiles(display_name)",
    )
    .eq("status", "published");

  if (error) throw error;

  const appHtml = readFileSync(APP_INDEX_PATH, "utf8");
  const postDir = resolve(DIST_DIR, "post");
  rmSync(postDir, { recursive: true, force: true });

  let written = 0;
  for (const post of (posts || []) as PublishedPost[]) {
    const slug = cleanSlug(post.slug);
    if (!slug) continue;

    const html = withArticleMeta(appHtml, articleMeta(post, slug));
    const outputPath = postFilePath(slug);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, html);
    written += 1;
  }

  console.log(`post meta: wrote ${written} article HTML files`);
}

main().catch((err) => {
  console.warn("post meta: failed to generate article HTML", err);
  process.exit(0);
});