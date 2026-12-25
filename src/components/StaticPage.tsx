import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTranslation } from 'react-i18next';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Skeleton } from '@/components/ui/skeleton';
import { Block } from '@/components/page-builder/types';
import { BlockRenderer } from '@/components/page-builder/BlockRenderer';
import DOMPurify from 'dompurify';
import { useParams } from 'react-router-dom';

function parseContent(content: string): { type: 'blocks'; blocks: Block[] } | { type: 'html'; html: string } {
  if (!content) return { type: 'blocks', blocks: [] };
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) return { type: 'blocks', blocks: parsed };
  } catch {
    // Legacy HTML content
  }
  return { type: 'html', html: content };
}

interface StaticPageProps {
  slug?: string;
}

export default function StaticPage({ slug: propSlug }: StaticPageProps) {
  const params = useParams();
  const slug = propSlug || params.slug || '';
  const { isRTL } = useLanguage();
  const { t } = useTranslation();

  const { data: page, isLoading } = useQuery({
    queryKey: ['page', slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pages')
        .select('*')
        .eq('slug', slug)
        .single();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <PublicLayout>
        <div className="container py-12 max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PublicLayout>
    );
  }

  const title = isRTL ? (page?.title_ar || page?.title_en) : page?.title_en;
  const rawContent = isRTL ? (page?.content_ar || page?.content_en) : page?.content_en;
  const content = parseContent(rawContent || '');

  return (
    <PublicLayout>
      <div className="container py-12">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold font-heading mb-8">{title}</h1>
          {content.type === 'blocks' ? (
            <BlockRenderer blocks={content.blocks} isRTL={isRTL} />
          ) : (
            <div
              className="prose prose-neutral dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content.html) }}
            />
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
