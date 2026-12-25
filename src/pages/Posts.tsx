import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PostCard } from '@/components/posts/PostCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Newspaper, LayoutGrid, Zap } from 'lucide-react';
import { TablePagination, paginate } from '@/components/cms/TablePagination';

export default function Posts() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const typeFilter = searchParams.get('type') || 'all';
  const initialSearch = searchParams.get('search') || '';
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const perPage = 9;

  useEffect(() => {
    setPage(1);
  }, [typeFilter, searchQuery]);

  const { data: posts, isLoading } = useQuery({
    queryKey: ['public-posts', typeFilter, searchQuery],
    queryFn: async () => {
      let query = supabase
        .from('posts')
        .select(`*, category:categories(*), author:profiles(*)`)
        .eq('status', 'published')
        .order('published_at', { ascending: false });

      if (typeFilter !== 'all' && ['article', 'breaking'].includes(typeFilter)) {
        query = query.eq('type', typeFilter as 'article' | 'breaking');
      }

      if (searchQuery.trim()) {
        const searchTerm = `%${searchQuery.trim()}%`;
        query = query.or(
          language === 'ar'
            ? `title_ar.ilike.${searchTerm},excerpt_ar.ilike.${searchTerm}`
            : `title_en.ilike.${searchTerm},excerpt_en.ilike.${searchTerm}`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const handleTypeChange = (value: string) => {
    if (value === 'all') {
      searchParams.delete('type');
    } else {
      searchParams.set('type', value);
    }
    setSearchParams(searchParams);
  };

  const typeLabels = {
    all: { icon: LayoutGrid, label: t('common.all') },
    article: { icon: Newspaper, label: t('content.articles') },
    breaking: { icon: Zap, label: t('home.breaking') },
  };

  return (
    <PublicLayout>
      <div className="container py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold font-heading">
            {typeFilter === 'all' ? t('cms.posts') : typeLabels[typeFilter as keyof typeof typeLabels]?.label}
          </h1>

          {/* Search */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 rtl:right-3 rtl:left-auto top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('nav.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rtl:pr-10 rtl:pl-3"
            />
          </div>
        </div>

        {/* Type Filter */}
        <Tabs value={typeFilter} onValueChange={handleTypeChange} className="mb-8">
          <TabsList>
            {Object.entries(typeLabels).map(([key, { icon: Icon, label }]) => (
              <TabsTrigger key={key} value={key} className="gap-2">
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Posts Grid */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/3] rounded-xl" />
            ))}
          </div>
        ) : posts && posts.length > 0 ? (
          <>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginate(posts, page, perPage).map(post => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
            <TablePagination
              page={page}
              totalItems={posts.length}
              perPage={perPage}
              onPageChange={(p) => {
                setPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isRTL={language === 'ar'}
            />
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <p>{t('common.noResults')}</p>
            {searchQuery && (
              <Button variant="link" onClick={() => setSearchQuery('')}>
                {t('common.all')}
              </Button>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
