import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Link, useParams } from 'react-router-dom';
import { PostCard } from '@/components/posts/PostCard';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronRight, ChevronLeft, FolderOpen } from 'lucide-react';
import { TammuzChatBubble } from '@/components/chatbot/TammuzChatBubble';

interface Category {
  id: string;
  name_en: string;
  name_ar: string;
  slug: string;
  description_en: string | null;
  description_ar: string | null;
  parent_id: string | null;
  sort_order: number;
}

export default function Categories() {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const { slug } = useParams();
  const ArrowIcon = isRTL ? ChevronLeft : ChevronRight;

  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories-hierarchical'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as Category[];
    },
  });

  const currentCategory = slug ? categories?.find(c => c.slug === slug) : null;

  const { data: posts, isLoading: postsLoading } = useQuery({
    queryKey: ['category-posts', currentCategory?.id],
    queryFn: async () => {
      if (!currentCategory) return [];
      
      // Get all subcategory IDs if this is a parent category
      const subcategoryIds = categories
        ?.filter(c => c.parent_id === currentCategory.id)
        .map(c => c.id) || [];
      
      const categoryIds = [currentCategory.id, ...subcategoryIds];
      
      const { data, error } = await supabase
        .from('posts')
        .select(`*, category:categories(*), author:profiles(*)`)
        .eq('status', 'published')
        .in('category_id', categoryIds)
        .order('published_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentCategory,
  });

  // Organize categories into hierarchy
  const parentCategories = categories?.filter(c => !c.parent_id) || [];
  const getSubcategories = (parentId: string) => 
    categories?.filter(c => c.parent_id === parentId) || [];

  const getName = (cat: Category) => language === 'ar' ? cat.name_ar : cat.name_en;
  const getDescription = (cat: Category) => language === 'ar' ? cat.description_ar : cat.description_en;

  if (slug && currentCategory) {
    // Show category detail with posts
    const parentCategory = currentCategory.parent_id 
      ? categories?.find(c => c.id === currentCategory.parent_id) 
      : null;
    const subcategories = getSubcategories(currentCategory.id);

    return (
      <PublicLayout>
        <div className="container py-8">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
            <Link to="/categories" className="hover:text-foreground">{t('categories.title')}</Link>
            {parentCategory && (
              <>
                <ArrowIcon className="h-4 w-4" />
                <Link to={`/categories/${parentCategory.slug}`} className="hover:text-foreground">
                  {getName(parentCategory)}
                </Link>
              </>
            )}
            <ArrowIcon className="h-4 w-4" />
            <span className="text-foreground font-medium">{getName(currentCategory)}</span>
          </nav>

          {/* Category Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold font-heading mb-2">{getName(currentCategory)}</h1>
            {getDescription(currentCategory) && (
              <p className="text-muted-foreground max-w-2xl">{getDescription(currentCategory)}</p>
            )}
          </div>

          {/* Subcategories */}
          {subcategories.length > 0 && (
            <div className="mb-8">
              <div className="flex flex-wrap gap-2">
                {subcategories.map(sub => (
                  <Link
                    key={sub.id}
                    to={`/categories/${sub.slug}`}
                    className="px-4 py-2 rounded-full bg-muted text-sm font-medium hover:bg-primary/10 transition-colors inline-flex items-center gap-1"
                  >
                    {getName(sub)}
                    <ArrowIcon className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Posts Grid */}
          {postsLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          ) : posts && posts.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map(post => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FolderOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>{t('common.noResults')}</p>
            </div>
          )}
        </div>
        {false && (currentCategory.slug === 'tammuz-july' ||
          parentCategory?.slug === 'tammuz-july') && <TammuzChatBubble />}
      </PublicLayout>
    );
  }

  // Show all categories overview
  return (
    <PublicLayout>
      <div className="container py-8">
        <h1 className="text-3xl font-bold font-heading mb-8">{t('categories.title')}</h1>

        {categoriesLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {parentCategories.map(parent => {
              const subs = getSubcategories(parent.id);
              return (
                <div key={parent.id} className="bg-card border rounded-xl p-6 hover:border-primary/50 transition-colors">
                  <Link to={`/categories/${parent.slug}`}>
                    <h2 className="text-xl font-bold font-heading mb-2 hover:text-primary transition-colors">
                      {getName(parent)}
                    </h2>
                  </Link>
                  {getDescription(parent) && (
                    <p className="text-muted-foreground text-sm mb-4 line-clamp-2">
                      {getDescription(parent)}
                    </p>
                  )}
                  {subs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {subs.map(sub => (
                        <Link
                          key={sub.id}
                          to={`/categories/${sub.slug}`}
                          className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
                        >
                          {getName(sub)}
                          <ArrowIcon className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
