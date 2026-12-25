import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';

export function BreakingNewsTicker() {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();

  const { data: breakingPosts } = useQuery({
    queryKey: ['breaking-news'],
    queryFn: async () => {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('posts')
        .select('id, slug, title_en, title_ar, published_at')
        .eq('type', 'breaking')
        .eq('status', 'published')
        .gte('published_at', twentyFourHoursAgo)
        .order('published_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 60000, // refresh every minute
  });

  if (!breakingPosts || breakingPosts.length === 0) return null;

  const items = breakingPosts.map((post) => {
    const title = language === 'ar' && post.title_ar ? post.title_ar : post.title_en;
    const safeSlug = encodeURIComponent(post.slug.replace(/^\/+/, ''));
    return { id: post.id, title, slug: safeSlug };
  });

  // Duplicate items for seamless loop
  const tickerItems = [...items, ...items];

  return (
    <div className="bg-destructive text-destructive-foreground relative overflow-hidden">
      <div className="flex items-center">
        {/* Label */}
        <div className="flex-shrink-0 bg-destructive-foreground text-destructive px-4 py-2 font-bold text-sm flex items-center gap-1.5 z-10">
          <Zap className="h-4 w-4" />
          {t('home.breaking')}
        </div>

        {/* Scrolling ticker */}
        <div className="overflow-hidden flex-1">
          <div
            className={`flex gap-8 whitespace-nowrap py-2 ${
              isRTL ? 'animate-ticker-rtl' : 'animate-ticker-ltr'
            }`}
          >
            {tickerItems.map((item, i) => (
              <Link
                key={`${item.id}-${i}`}
                to={`/post/${item.slug}`}
                className="inline-flex items-center gap-2 text-sm font-medium hover:underline"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-destructive-foreground flex-shrink-0" />
                {item.title}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
