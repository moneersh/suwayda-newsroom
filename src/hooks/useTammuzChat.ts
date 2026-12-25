import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';

export interface ChatSource {
  ref: string;
  slug: string;
  title_en: string;
  title_ar: string | null;
  published_at: string | null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tammuz-chat`;
const PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export function useTammuzChat(language: 'en' | 'ar') {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setIsStreaming(false);
  }, []);

  const send = useCallback(
    async (input: string) => {
      const trimmed = input.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: ChatMessage = { role: 'user', content: trimmed };
      const history = [...messages, userMsg];
      setMessages(history);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let assistantText = '';
      let assistantSources: ChatSource[] | undefined;

      const upsertAssistant = () => {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant') {
            return prev.map((m, i) =>
              i === prev.length - 1
                ? { ...m, content: assistantText, sources: assistantSources }
                : m
            );
          }
          return [
            ...prev,
            { role: 'assistant', content: assistantText, sources: assistantSources },
          ];
        });
      };

      try {
        const resp = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            messages: history.map(({ role, content }) => ({ role, content })),
            language,
          }),
          signal: controller.signal,
        });

        if (!resp.ok || !resp.body) {
          let msg = 'Something went wrong. Please try again.';
          try {
            const errJson = await resp.json();
            if (errJson?.error) msg = errJson.error;
          } catch {}
          toast.error(msg);
          setMessages((prev) => prev.slice(0, -1)); // drop the user message
          return;
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let idx: number;
          while ((idx = buffer.indexOf('\n')) !== -1) {
            let line = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 1);
            if (line.endsWith('\r')) line = line.slice(0, -1);

            // Custom sources event from edge function
            if (line.startsWith('event: sources')) continue;
            if (!line.startsWith('data: ')) continue;

            const payload = line.slice(6).trim();
            if (!payload || payload === '[DONE]') continue;

            try {
              const parsed = JSON.parse(payload);
              if (parsed.sources) {
                assistantSources = parsed.sources;
                continue;
              }
              const delta = parsed.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length) {
                assistantText += delta;
                upsertAssistant();
              }
            } catch {
              // partial line — restore and wait for more
              buffer = line + '\n' + buffer;
              break;
            }
          }
        }
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        console.error('Chat error', e);
        toast.error('Connection error. Please try again.');
        setMessages((prev) => prev.slice(0, -1));
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, isStreaming, language]
  );

  return { messages, isStreaming, send, reset };
}
