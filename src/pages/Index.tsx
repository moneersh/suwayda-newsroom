import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PostCard } from '@/components/posts/PostCard';
import { CategoryList } from '@/components/categories/CategoryList';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from 'react-router-dom';

export default function Home() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();

  const { data: posts, isLoading: postsLoading } = useQuery({
    queryKey: ['published-posts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('posts')
        .select(`*, category:categories(*), author:profiles(*)`)
        .eq('status', 'published')
        .neq('type', 'breaking')
        .order('is_pinned', { ascending: false })
        .order('pinned_order', { ascending: true, nullsFirst: false })
        .order('published_at', { ascending: false })
        .limit(12);
      if (error) throw error;
      return data;
    },
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*').order('name_en');
      if (error) throw error;
      return data;
    },
  });

  const featuredPost = posts?.[0];
  const latestPosts = posts?.slice(1, 7) || [];
  const morePosts = posts?.slice(7) || [];

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-8">
        <div className="container">
          {/* Categories */}
          {categories && categories.length > 0 && (
            <div className="mb-8">
              <CategoryList categories={categories} />
            </div>
          )}

          {/* Featured + Latest Grid */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Featured Post */}
            <div className="lg:col-span-2">
              {postsLoading ? (
                <Skeleton className="aspect-[16/9] rounded-xl" />
              ) : featuredPost ? (
                <PostCard post={featuredPost} variant="featured" />
              ) : (
                <div className="aspect-[16/9] rounded-xl bg-muted flex items-center justify-center">
                  <p className="text-muted-foreground">{t('common.noResults')}</p>
                </div>
              )}
            </div>

            {/* Sidebar - Latest */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold font-heading flex items-center gap-2">
                <span className="w-1 h-6 bg-accent rounded-full" />
                {t('home.latest')}
              </h2>
              <div className="space-y-2">
                {postsLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-4 p-3">
                      <Skeleton className="w-24 h-24 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))
                ) : latestPosts.length > 0 ? (
                  latestPosts.slice(0, 4).map((post) => (
                    <PostCard key={post.id} post={post} variant="compact" />
                  ))
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* More Posts */}
      {morePosts.length > 0 && (
        <section className="py-12">
          <div className="container">
            <h2 className="text-2xl font-bold font-heading mb-8 flex items-center gap-2">
              <span className="w-1 h-6 bg-accent rounded-full" />
              {t('home.moreNews')}
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {morePosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </div>
        </section>
      )}
    </PublicLayout>
  );
}
