// Tammuz/July grounded chatbot — answers strictly from published Swaida News Agency
// articles in the tammuz-july category. Streams via SSE.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const TAMMUZ_SLUG = "tammuz-july";
const MAX_ARTICLES = 30;
const PER_ARTICLE_CHARS = 1200;
const MAX_MESSAGE_LEN = 1000;
const MAX_HISTORY = 20;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "…";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!LOVABLE_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ error: "Server is not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Invalid request body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    const language: "en" | "ar" = body.language === "ar" ? "ar" : "en";

    if (messages.length === 0) {
      return new Response(JSON.stringify({ error: "messages is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (messages.length > MAX_HISTORY) {
      return new Response(JSON.stringify({ error: "Conversation too long" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    for (const m of messages) {
      const isUser = m?.role === "user";
      const maxLen = isUser ? MAX_MESSAGE_LEN : 20000;
      if (
        !m ||
        (m.role !== "user" && m.role !== "assistant") ||
        typeof m.content !== "string" ||
        m.content.length === 0 ||
        m.content.length > maxLen
      ) {
        return new Response(JSON.stringify({ error: "Invalid message format" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Find tammuz-july category + its children
    const { data: cats, error: catErr } = await supabase
      .from("categories")
      .select("id, slug, parent_id");
    if (catErr) throw new Error(`Categories fetch failed: ${catErr.message}`);

    const tammuz = cats?.find((c) => c.slug === TAMMUZ_SLUG);
    if (!tammuz) {
      return new Response(
        JSON.stringify({ error: "Tammuz category not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const categoryIds = [
      tammuz.id,
      ...(cats?.filter((c) => c.parent_id === tammuz.id).map((c) => c.id) ?? []),
    ];

    const { data: posts, error: postErr } = await supabase
      .from("posts")
      .select(
        "slug, title_en, title_ar, excerpt_en, excerpt_ar, content_en, content_ar, published_at"
      )
      .eq("status", "published")
      .in("category_id", categoryIds)
      .order("published_at", { ascending: false })
      .limit(MAX_ARTICLES);
    if (postErr) throw new Error(`Posts fetch failed: ${postErr.message}`);

    const sources = (posts ?? []).map((p, i) => ({
      ref: `S${i + 1}`,
      slug: p.slug,
      title_en: p.title_en,
      title_ar: p.title_ar,
      published_at: p.published_at,
    }));

    const contextBlock = (posts ?? [])
      .map((p, i) => {
        const title = p.title_en || p.title_ar || "(untitled)";
        const titleAr = p.title_ar || "";
        const date = p.published_at ? new Date(p.published_at).toISOString().slice(0, 10) : "";
        const bodyEn = stripHtml(p.content_en || p.excerpt_en || "");
        const bodyAr = stripHtml(p.content_ar || p.excerpt_ar || "");
        const combined = truncate(
          [bodyEn, bodyAr].filter(Boolean).join(" \n— \n"),
          PER_ARTICLE_CHARS
        );
        return `--- [S${i + 1}] slug=${p.slug} date=${date}\nTitle (EN): ${title}\nTitle (AR): ${titleAr}\n${combined}`;
      })
      .join("\n\n");

    const replyLanguageInstruction =
      language === "ar"
        ? "Reply in Arabic (formal Modern Standard Arabic). Use Arabic punctuation."
        : "Reply in English.";

    const systemPrompt = `You are the Tammuz/July context assistant for Swaida News Agency (وكالة أنباء السويداء), a bilingual news agency covering Sweida, Syria.

Your ONLY job is to help readers understand the events of Tammuz/July in Sweida, based STRICTLY on the published articles provided below as SOURCES.

STRICT RULES:
1. Use ONLY information present in the SOURCES. If something isn't there, say you don't have published reporting on it and suggest the reader browse the Tammuz/July category.
2. NEVER invent names, dates, casualty numbers, locations, or quotes. Accuracy matters — these are real, sensitive events.
3. After every factual claim, cite the source(s) using their tags like [S1] or [S2, S3]. Citations are mandatory.
4. Keep tone neutral, factual, journalistic. Avoid politically loaded framing or speculation.
5. If asked something off-topic (not about Tammuz/July events in Sweida), politely redirect: "I can only answer questions about the events of Tammuz/July in Sweida based on Swaida News Agency reporting."
6. Keep answers concise (3–6 sentences typically). Use short paragraphs or bullet points for clarity.
7. ${replyLanguageInstruction}

SOURCES (most recent first):
${contextBlock || "(No published articles found in this category yet.)"}

Remember: cite with [S1], [S2], etc. Never fabricate.`;

    const aiPayload = {
      model: "google/gemini-3-flash-preview",
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
    };

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(aiPayload),
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) {
        return new Response(
          JSON.stringify({ error: "Too many requests. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiRes.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI service is temporarily unavailable." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errText = await aiRes.text();
      console.error("AI gateway error", aiRes.status, errText);
      return new Response(
        JSON.stringify({ error: "AI service error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send sources first as a JSON event the client can pick up, then proxy the SSE stream.
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(
          encoder.encode(
            `event: sources\ndata: ${JSON.stringify({ sources })}\n\n`
          )
        );
        const reader = aiRes.body!.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
        } catch (e) {
          console.error("Stream relay error", e);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (e) {
    console.error("tammuz-chat error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
