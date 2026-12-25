import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Eye, MapPin, ArrowLeft, ArrowRight, Images, Share2, Link as LinkIcon, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import DOMPurify from 'dompurify';
import { toast } from 'sonner';

interface Post {
  id: string;
  slug: string;
  type: 'article' | 'video' | 'gallery';
  status: string;
  title_en: string;
  title_ar: string | null;
  excerpt_en: string | null;
  excerpt_ar: string | null;
  content_en: string | null;
  content_ar: string | null;
  featured_image_path: string | null;
  gallery_cover_image_path: string | null;
  video_url: string | null;
  video_storage_path: string | null;
  published_at: string | null;
  view_count: number | null;
  location: string | null;
  source_credit: string | null;
  category: {
    name_en: string;
    name_ar: string;
    slug: string;
  } | null;
  author: {
    display_name: string;
    avatar_url: string | null;
  } | null;
}

interface GalleryItem {
  id: string;
  image_path: string;
  caption_en: string | null;
  caption_ar: string | null;
  credit: string | null;
  sort_order: number | null;
}

function getStorageUrl(path: string) {
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/public_media/${path}`;
}

function getVideoEmbedUrl(url: string): string | null {
  // YouTube
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
}

export default function PostDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const [post, setPost] = useState<Post | null>(null);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedImage, setSelectedImage] = useState<number>(0);
  const [uniqueViews, setUniqueViews] = useState<number>(0);

  useEffect(() => {
    if (!slug) return;
    const decodedSlug = decodeURIComponent(slug).replace(/^\/+/, '');

    async function fetchPost() {
      setLoading(true);
      // Try matching slug as-is and with leading slash (some slugs stored with /)
      const { data, error } = await supabase
        .from('posts')
        .select('*, category:categories(*), author:profiles(*)')
        .or(`slug.eq.${decodedSlug},slug.eq./${decodedSlug}`)
        .eq('status', 'published')
        .maybeSingle();

      if (error || !data) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setPost(data as unknown as Post);

      // Fetch unique view count
      const { data: viewsData } = await supabase.rpc('get_post_unique_views', { _post_id: data.id });
      if (typeof viewsData === 'number') setUniqueViews(viewsData);

      // Track unique view
      import('@/lib/visitor').then(async ({ getVisitorId }) => {
        const { error: trackError } = await supabase
          .from('post_views')
          .upsert(
            { post_id: data.id, visitor_id: getVisitorId() },
            { onConflict: 'post_id,visitor_id' }
          );
        if (!trackError) {
          // Refresh the count after tracking
          const { data: refreshed } = await supabase.rpc('get_post_unique_views', { _post_id: data.id });
          if (typeof refreshed === 'number') setUniqueViews(refreshed);
        }
      });

      // Fetch gallery items if gallery post
      if (data.type === 'gallery') {
        const { data: items } = await supabase
          .from('gallery_items')
          .select('*')
          .eq('post_id', data.id)
          .order('sort_order', { ascending: true });
        if (items) setGalleryItems(items);
      }

      setLoading(false);
    }

    fetchPost();
  }, [slug]);

  if (loading) {
    return (
      <PublicLayout>
        <div className="container max-w-4xl mx-auto px-4 py-12">
          <Skeleton className="h-8 w-3/4 mb-4" />
          <Skeleton className="h-4 w-1/2 mb-8" />
          <Skeleton className="aspect-video w-full mb-8 rounded-xl" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </PublicLayout>
    );
  }

  if (notFound || !post) {
    return (
      <PublicLayout>
        <div className="container max-w-4xl mx-auto px-4 py-24 text-center">
          <h1 className="text-3xl font-bold font-heading mb-4 text-foreground">
            {t('common.postNotFound', 'Post not found')}
          </h1>
          <p className="text-muted-foreground mb-8">
            {t('common.postNotFoundDesc', 'The post you are looking for does not exist or has been removed.')}
          </p>
          <Link
            to="/posts"
            className="inline-flex items-center gap-2 text-accent hover:underline"
          >
            {isRTL ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            {t('common.backToPosts', 'Back to posts')}
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const title = language === 'ar' && post.title_ar ? post.title_ar : post.title_en;
  const content = language === 'ar' && post.content_ar ? post.content_ar : post.content_en;
  const excerpt = language === 'ar' && post.excerpt_ar ? post.excerpt_ar : post.excerpt_en;
  const categoryName = post.category
    ? (language === 'ar' ? post.category.name_ar : post.category.name_en)
    : null;

  const heroImage = post.featured_image_path || post.gallery_cover_image_path;
  const heroUrl = heroImage ? getStorageUrl(heroImage) : null;

  const formattedDate = post.published_at
    ? format(new Date(post.published_at), 'PPP', { locale: isRTL ? ar : enUS })
    : null;

  const embedUrl = post.video_url ? getVideoEmbedUrl(post.video_url) : null;
  const videoStorageUrl = post.video_storage_path
    ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/videos/${post.video_storage_path}`
    : null;

  return (
    <PublicLayout>
      <article className="pb-16">
        {/* Hero image */}
        {heroUrl && post.type !== 'video' && (
          <div className="w-full max-h-[500px] overflow-hidden">
            <img
              src={heroUrl}
              alt={title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="container max-w-4xl mx-auto px-4 pt-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
            <Link to="/" className="hover:text-accent transition-colors">
              {t('nav.home', 'Home')}
            </Link>
            <span>/</span>
            <Link to="/posts" className="hover:text-accent transition-colors">
              {t('nav.posts', 'Posts')}
            </Link>
            {categoryName && post.category && (
              <>
                <span>/</span>
                <Link to={`/categories/${post.category.slug}`} className="hover:text-accent transition-colors">
                  {categoryName}
                </Link>
              </>
            )}
          </div>

          {/* Category badge */}
          {categoryName && (
            <Badge variant="secondary" className="mb-4">
              {categoryName}
            </Badge>
          )}

          {/* Title */}
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold font-heading text-foreground mb-4 leading-tight">
            {title}
          </h1>

          {/* Excerpt */}
          {excerpt && (
            <p className="text-lg text-muted-foreground mb-6 leading-relaxed">
              {excerpt}
            </p>
          )}

          {/* Meta */}
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-8 pb-8 border-b">
            {formattedDate && (
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {formattedDate}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Eye className="h-4 w-4" />
              {uniqueViews} {t('common.views', 'views')}
            </span>
            {post.location && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {post.location}
              </span>
            )}
          </div>

          {/* Video embed */}
          {post.type === 'video' && (
            <div className="mb-8">
              {embedUrl ? (
                <div className="aspect-video rounded-xl overflow-hidden">
                  <iframe
                    src={embedUrl}
                    title={title}
                    className="w-full h-full"
                    allowFullScreen
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  />
                </div>
              ) : videoStorageUrl ? (
                <div className="aspect-video rounded-xl overflow-hidden bg-black">
                  <video
                    src={videoStorageUrl}
                    controls
                    className="w-full h-full"
                  />
                </div>
              ) : null}
            </div>
          )}

          {/* Gallery */}
          {post.type === 'gallery' && galleryItems.length > 0 && (
            <div className="mb-8">
              {/* Main image */}
              <div className="aspect-video rounded-xl overflow-hidden mb-4 bg-muted">
                <img
                  src={getStorageUrl(galleryItems[selectedImage].image_path)}
                  alt={
                    (language === 'ar'
                      ? galleryItems[selectedImage].caption_ar
                      : galleryItems[selectedImage].caption_en) || title
                  }
                  className="w-full h-full object-contain"
                />
              </div>
              {/* Caption */}
              {(galleryItems[selectedImage].caption_en || galleryItems[selectedImage].caption_ar) && (
                <p className="text-sm text-muted-foreground text-center mb-4">
                  {language === 'ar'
                    ? galleryItems[selectedImage].caption_ar || galleryItems[selectedImage].caption_en
                    : galleryItems[selectedImage].caption_en || galleryItems[selectedImage].caption_ar}
                  {galleryItems[selectedImage].credit && (
                    <span className="ms-2 text-xs">— {galleryItems[selectedImage].credit}</span>
                  )}
                </p>
              )}
              {/* Thumbnails */}
              <div className="flex gap-2 overflow-x-auto pb-2">
                {galleryItems.map((item, idx) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedImage(idx)}
                    className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-colors ${
                      idx === selectedImage ? 'border-accent' : 'border-transparent'
                    }`}
                  >
                    <img
                      src={getStorageUrl(item.image_path)}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                <Images className="h-3.5 w-3.5" />
                {galleryItems.length} {t('common.photos', 'photos')}
              </div>
            </div>
          )}

          {/* Content */}
          {content && (
            <div
              className="prose prose-lg max-w-none dark:prose-invert"
              dir={isRTL ? 'rtl' : 'ltr'}
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content, {
                ADD_TAGS: ['iframe', 'video', 'source'],
                ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'src', 'width', 'height', 'controls', 'poster', 'preload', 'target', 'rel', 'class', 'style'],
              }) }}
            />
          )}

          {/* Source credit */}
          {post.source_credit && (
            <p className="mt-8 text-sm text-muted-foreground border-t pt-4">
              {t('common.source', 'Source')}: {post.source_credit}
            </p>
          )}

          {/* Social Sharing */}
          <ShareSection title={title} slug={post.slug} isRTL={isRTL} />
          
        </div>
      </article>
    </PublicLayout>
  );
}

function ShareSection({ title, slug, isRTL }: { title: string; slug: string; isRTL: boolean }) {
  // Public article URL — every user-facing share action must expose the branded domain.
  const cleanSlug = encodeURIComponent(slug.replace(/^\/+/, ''));
  const canonicalUrl = `https://swaidanews.com/post/${cleanSlug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      toast.success(isRTL ? 'تم نسخ الرابط' : 'Link copied!');
    } catch {
      toast.error(isRTL ? 'فشل النسخ' : 'Failed to copy');
    }
  };

  const nativeShare = async () => {
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({ title, url: canonicalUrl });
      } catch {
        /* user cancelled */
      }
    } else {
      copyLink();
    }
  };

  return (
    <div className="mt-8 pt-6 border-t">
      <p className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
        <Share2 className="h-4 w-4" />
        {isRTL ? 'مشاركة' : 'Share this post'}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(title)}`, '_blank')}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          {isRTL ? 'تويتر' : 'Twitter'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}`, '_blank')}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
          {isRTL ? 'فيسبوك' : 'Facebook'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(title + ' ' + canonicalUrl)}`, '_blank')}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          {isRTL ? 'واتساب' : 'WhatsApp'}
        </Button>
        <Button variant="outline" size="sm" className="gap-2" onClick={copyLink}>
          <LinkIcon className="h-4 w-4" />
          {isRTL ? 'نسخ الرابط' : 'Copy link'}
        </Button>
        <Button variant="outline" size="sm" className="gap-2" onClick={nativeShare}>
          <Share className="h-4 w-4" />
          {isRTL ? 'مشاركة...' : 'Share...'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground mt-3">
        {isRTL
          ? 'تستخدم كل خيارات المشاركة رابط المقال الرسمي مباشرةً.'
          : 'All share options use the official article URL directly.'}
      </p>
    </div>
  );
}
