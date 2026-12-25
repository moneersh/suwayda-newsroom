import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { Badge } from '@/components/ui/badge';
import { Calendar, Eye, Play, Images, Zap, Pin } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

interface PostCardProps {
  post: {
    id: string;
    slug: string;
    type: 'article' | 'video' | 'gallery' | 'breaking';
    title_en: string;
    title_ar: string | null;
    excerpt_en: string | null;
    excerpt_ar: string | null;
    featured_image_path: string | null;
    gallery_cover_image_path: string | null;
    published_at: string | null;
    view_count: number | null;
    is_pinned?: boolean | null;
    category?: {
      name_en: string;
      name_ar: string;
      slug: string;
    } | null;
    author?: {
      display_name: string;
    } | null;
  };
  variant?: 'default' | 'featured' | 'compact';
}

export function PostCard({ post, variant = 'default' }: PostCardProps) {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const safeSlug = encodeURIComponent(post.slug.replace(/^\/+/, ''));

  const title = language === 'ar' && post.title_ar ? post.title_ar : post.title_en;
  const excerpt = language === 'ar' && post.excerpt_ar ? post.excerpt_ar : post.excerpt_en;
  const categoryName = post.category 
    ? (language === 'ar' ? post.category.name_ar : post.category.name_en)
    : null;
  
  const imagePath = post.featured_image_path || post.gallery_cover_image_path;
  const imageUrl = imagePath 
    ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/public_media/${imagePath}`
    : '/placeholder.svg';

  const formattedDate = post.published_at 
    ? format(new Date(post.published_at), 'PPP', { locale: isRTL ? ar : enUS })
    : null;

  const TypeIcon = post.type === 'video' ? Play : post.type === 'gallery' ? Images : post.type === 'breaking' ? Zap : null;

  const actionText = post.type === 'video' 
    ? t('common.watchNow') 
    : post.type === 'gallery' 
      ? t('common.viewGallery') 
      : t('common.readMore');

  if (variant === 'featured') {
    return (
      <Link 
        to={`/post/${safeSlug}`}
        className="group relative block overflow-hidden rounded-xl news-card-hover"
      >
        <div className="aspect-[16/9] overflow-hidden">
          <img
            src={imageUrl}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/40 to-transparent" />
        <div className="absolute bottom-0 start-0 end-0 p-6 text-primary-foreground">
          <div className="flex items-center gap-2 mb-3">
            {categoryName && (
              <Badge variant="secondary" className="bg-accent text-accent-foreground">
                {categoryName}
              </Badge>
            )}
            {post.is_pinned && (
              <Badge variant="secondary" className="bg-primary text-primary-foreground gap-1">
                <Pin className="h-3 w-3" />
                {isRTL ? 'مثبّت' : 'Pinned'}
              </Badge>
            )}
          </div>
          {TypeIcon && (
            <div className="absolute top-4 end-4 p-2 rounded-full bg-accent/90">
              <TypeIcon className="h-5 w-5 text-accent-foreground" />
            </div>
          )}
          <h3 className="text-2xl lg:text-3xl font-bold font-heading mb-2 line-clamp-2">
            {title}
          </h3>
          {excerpt && (
            <p className="text-primary-foreground/80 line-clamp-2 mb-4">
              {excerpt}
            </p>
          )}
          <div className="flex items-center gap-4 text-sm text-primary-foreground/70">
            {formattedDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formattedDate}
              </span>
            )}
            {post.view_count !== null && (
              <span className="flex items-center gap-1">
                <Eye className="h-4 w-4" />
                {post.view_count} {t('common.views')}
              </span>
            )}
          </div>
        </div>
      </Link>
    );
  }

  if (variant === 'compact') {
    return (
      <Link 
        to={`/post/${safeSlug}`}
        className="group flex gap-4 p-3 rounded-lg hover:bg-muted transition-colors"
      >
        <div className="w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden">
          <img
            src={imageUrl}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-sm line-clamp-2 group-hover:text-accent transition-colors">
            {title}
          </h4>
          {formattedDate && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formattedDate}
            </p>
          )}
        </div>
      </Link>
    );
  }

  return (
    <Link 
      to={`/post/${safeSlug}`}
      className="group block overflow-hidden rounded-xl bg-card border news-card-hover"
    >
      <div className="aspect-[16/10] overflow-hidden relative">
        <img
          src={imageUrl}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {TypeIcon && (
          <div className="absolute top-3 end-3 p-2 rounded-full bg-primary/90 text-primary-foreground">
            <TypeIcon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-center gap-2 mb-3">
          {categoryName && (
            <Badge variant="outline" className="text-xs">
              {categoryName}
            </Badge>
          )}
          {post.is_pinned && (
            <Badge variant="secondary" className="text-xs gap-1">
              <Pin className="h-3 w-3" />
              {isRTL ? 'مثبّت' : 'Pinned'}
            </Badge>
          )}
        </div>
        <h3 className="font-bold font-heading text-lg mb-2 line-clamp-2 group-hover:text-accent transition-colors">
          {title}
        </h3>
        {excerpt && (
          <p className="text-muted-foreground text-sm line-clamp-2 mb-4">
            {excerpt}
          </p>
        )}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            {formattedDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formattedDate}
              </span>
            )}
          </div>
          <span className="font-medium text-accent">
            {actionText} →
          </span>
        </div>
      </div>
    </Link>
  );
}
