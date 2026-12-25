# Fix link-preview shows generic "Lovable" image

## Why it looks wrong today

When you paste `https://swaidanews.com/post/<slug>` into WhatsApp / Facebook / iMessage / X, the crawler is not a real browser — it only reads the **static `index.html`** that the app ships with. Two problems come out of that:

1. `index.html` still points `og:image` at Lovable's default:
   `https://lovable.dev/opengraph-image-p98pqg.png` — that is the pink "Build something lovable" card you see in the screenshot.
2. Because this is a client-rendered SPA (no SSR), the per-article title / description / image never make it into the HTML the crawler sees. Every article falls back to the site-wide tags.

We already have an edge function (`supabase/functions/og-meta/index.ts`) that returns proper per-article OG HTML and then redirects real users to `/post/<slug>`. It just isn't being used because nothing links to it.

## What we'll change

### 1. Clean up sitewide tags in `index.html`
- Remove the two `lovable.dev/opengraph-image-p98pqg.png` lines (`og:image` and `twitter:image`).
- Leave hosting to inject the platform-provided social preview for the homepage. (Lovable hosting auto-injects an `og:image` when the page has none.)
- Drop `twitter:site="@Lovable"`.

Result: sharing the homepage or any non-post page will show the site name + description with the hosting-generated preview, not the Lovable placeholder.

### 2. Make the article Share button share the og-meta URL
In `src/pages/PostDetail.tsx`, the existing Share/Copy-link buttons currently share `window.location.href` (i.e. `/post/<slug>`). Change them to share the edge-function URL instead:

```
https://rivewhxpypntdpdgephq.supabase.co/functions/v1/og-meta?slug=<slug>
```

That URL:
- Serves the crawler proper `<title>`, `og:title`, `og:description`, `og:image` (the article's featured image), `article:published_time`, `article:author`, locale (ar/en), etc.
- Immediately redirects a human clicker to `https://swaidanews.com/post/<slug>` via meta-refresh + JS, so end-users still land on the real article.

Net effect: any link the user copies from the site itself → rich preview with article title, excerpt and image.

### 3. (Optional but recommended) Point og-meta at the swaidanews.com origin unconditionally
Small tweak in `supabase/functions/og-meta/index.ts` so the redirect target is always `https://swaidanews.com` (not the referer host), so previews posted from anywhere land on the canonical domain.

## What this does NOT fix

- Links to `/post/<slug>` that are **already cached** by Facebook/WhatsApp/iMessage. Those platforms cache previews aggressively; the fresh preview only appears after they re-scrape (usually days, or immediately if you paste through the Facebook Sharing Debugger / LinkedIn Post Inspector / X Card Validator).
- Direct pastes of `swaidanews.com/post/...` typed by other people (not copied from our Share button) will still hit the static SPA and get the sitewide preview — not per-article. True per-article previews for arbitrary URLs would require SSR / a Netlify-style user-agent redirect, which this stack doesn't support. If you want that later, we'd switch the stack to the SSR (TanStack) variant.

## Files touched

- `index.html` — remove Lovable placeholder og/twitter image tags
- `src/pages/PostDetail.tsx` — Share and Copy-link buttons use the og-meta URL
- `supabase/functions/og-meta/index.ts` — hardcode canonical redirect origin (optional)

## After deploy

1. Publish.
2. Open https://developers.facebook.com/tools/debug/ and paste one article URL → click "Scrape Again". Preview should now show the article image + title.
3. Do the same in https://www.linkedin.com/post-inspector/ and https://cards-dev.twitter.com/validator (or just re-share to X).
