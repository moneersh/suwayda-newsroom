import { useState, useEffect, useRef, FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MessageCircle, X, Send, RotateCcw, Sparkles, ExternalLink, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { useTammuzChat, ChatSource } from '@/hooks/useTammuzChat';
import { cn } from '@/lib/utils';

const SUGGESTED_QUESTIONS = {
  en: [
    'What happened in Tammuz/July in Sweida?',
    'Give me a timeline of the events',
    'Who was affected?',
    'What are the latest updates?',
  ],
  ar: [
    'ماذا حدث في تموز/يوليو في السويداء؟',
    'أعطني جدولاً زمنياً للأحداث',
    'من تأثر بالأحداث؟',
    'ما هي آخر المستجدات؟',
  ],
};

const COPY = {
  en: {
    title: 'Tammuz/July Assistant',
    welcome:
      "Ask me about the events of Tammuz/July in Sweida. I answer using Swaida News Agency's published reporting.",
    placeholder: 'Type your question…',
    suggested: 'Try asking:',
    sources: 'Sources',
    disclaimer:
      'AI-generated summary based on Swaida News Agency reporting. Always refer to the source articles for full context.',
    open: 'Ask about Tammuz/July',
    reset: 'New conversation',
    close: 'Close',
    send: 'Send',
    thinking: 'Thinking…',
  },
  ar: {
    title: 'مساعد تموز/يوليو',
    welcome:
      'اسألني عن أحداث تموز/يوليو في السويداء. أجيب استناداً إلى التقارير المنشورة لوكالة أنباء السويداء.',
    placeholder: 'اكتب سؤالك…',
    suggested: 'جرّب أن تسأل:',
    sources: 'المصادر',
    disclaimer:
      'ملخص مُولَّد بالذكاء الاصطناعي استناداً إلى تقارير وكالة أنباء السويداء. يُرجى دائماً مراجعة المقالات الأصلية للسياق الكامل.',
    open: 'اسأل عن تموز/يوليو',
    reset: 'محادثة جديدة',
    close: 'إغلاق',
    send: 'إرسال',
    thinking: 'يفكر…',
  },
};

function SourcesList({ sources, label }: { sources: ChatSource[]; label: string }) {
  const { language } = useLanguage();
  // Only show sources actually referenced in the message — keep all for simplicity in V1
  const visible = sources.slice(0, 6);
  if (visible.length === 0) return null;
  return (
    <div className="mt-3 pt-3 border-t border-border/50">
      <div className="text-xs font-semibold text-muted-foreground mb-2">{label}</div>
      <ul className="space-y-1.5">
        {visible.map((s) => {
          const title = (language === 'ar' ? s.title_ar : s.title_en) || s.title_en;
          return (
            <li key={s.slug}>
              <Link
                to={`/post/${s.slug}`}
                className="text-xs text-primary hover:underline inline-flex items-center gap-1 leading-snug"
              >
                <span className="font-mono opacity-70">[{s.ref}]</span>
                <span className="line-clamp-2">{title}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TammuzChatBubble() {
  const { language, isRTL } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const { messages, isStreaming, send, reset } = useTammuzChat(language as 'en' | 'ar');
  const scrollRef = useRef<HTMLDivElement>(null);
  const copy = COPY[language as 'en' | 'ar'] || COPY.en;
  const suggested = SUGGESTED_QUESTIONS[language as 'en' | 'ar'] || SUGGESTED_QUESTIONS.en;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    send(input);
    setInput('');
  };

  const handleSuggested = (q: string) => {
    if (isStreaming) return;
    send(q);
  };

  const positionClass = isRTL ? 'left-4 sm:left-6' : 'right-4 sm:right-6';

  return (
    <>
      {/* Floating bubble */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label={copy.open}
          className={cn(
            'fixed bottom-4 sm:bottom-6 z-40',
            positionClass,
            'group flex items-center gap-2 rounded-full bg-primary text-primary-foreground',
            'px-4 py-3 shadow-lg hover:shadow-xl transition-all',
            'hover:scale-105 active:scale-95',
            'animate-fade-in'
          )}
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline text-sm font-medium pe-1">{copy.open}</span>
          <Sparkles className="h-3.5 w-3.5 opacity-80" />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div
          className={cn(
            'fixed z-50 bg-card border border-border shadow-2xl flex flex-col',
            'bottom-0 sm:bottom-6',
            isRTL ? 'left-0 sm:left-6' : 'right-0 sm:right-6',
            'w-full sm:w-[400px] h-[100dvh] sm:h-[600px] sm:max-h-[calc(100vh-4rem)]',
            'sm:rounded-xl overflow-hidden animate-slide-up'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-primary text-primary-foreground">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0" />
              <h3 className="font-semibold text-sm truncate">{copy.title}</h3>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={reset}
                  className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/10"
                  aria-label={copy.reset}
                  title={copy.reset}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/10"
                aria-label={copy.close}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="rounded-lg bg-muted/60 p-4 text-sm text-foreground leading-relaxed">
                    {copy.welcome}
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-2">
                      {copy.suggested}
                    </div>
                    <div className="flex flex-col gap-2">
                      {suggested.map((q) => (
                        <button
                          key={q}
                          onClick={() => handleSuggested(q)}
                          className="text-start text-sm rounded-lg border border-border bg-background hover:bg-muted hover:border-primary/40 transition-colors px-3 py-2"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex',
                    m.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm',
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground'
                    )}
                  >
                    {m.role === 'assistant' ? (
                      <>
                        <div className="prose prose-sm max-w-none dark:prose-invert [&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5">
                          <ReactMarkdown>{m.content || '…'}</ReactMarkdown>
                        </div>
                        {m.sources && m.sources.length > 0 && (
                          <SourcesList sources={m.sources} label={copy.sources} />
                        )}
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    )}
                  </div>
                </div>
              ))}

              {isStreaming &&
                messages[messages.length - 1]?.role === 'user' && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl px-3.5 py-2.5 bg-muted text-muted-foreground text-sm inline-flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {copy.thinking}
                    </div>
                  </div>
                )}
            </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-border p-3 bg-background"
          >
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.placeholder}
                disabled={isStreaming}
                maxLength={1000}
                className="flex-1"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!input.trim() || isStreaming}
                aria-label={copy.send}
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 rtl-flip" />
                )}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-2 leading-snug">
              {copy.disclaimer}
            </p>
          </form>
        </div>
      )}
    </>
  );
}
