import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { Pin, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Category {
  id: string;
  name_en: string;
  name_ar: string;
  slug: string;
  is_protected?: boolean | null;
  sort_order?: number | null;
}

interface CategoryListProps {
  categories: Category[];
  selectedSlug?: string;
}

export function CategoryList({ categories, selectedSlug }: CategoryListProps) {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();

  // Sort: protected/pinned first, then by sort_order, then by name
  const sorted = [...categories].sort((a, b) => {
    if (!!b.is_protected !== !!a.is_protected) return b.is_protected ? 1 : -1;
    const so = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (so !== 0) return so;
    const an = language === 'ar' ? a.name_ar : a.name_en;
    const bn = language === 'ar' ? b.name_ar : b.name_en;
    return (an || '').localeCompare(bn || '');
  });

  const baseChip =
    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 min-h-[40px] text-sm font-medium transition-all border';

  return (
    <section aria-label={t('categories.title')} className="space-y-3">
      {/* Section header */}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t('categories.title')}
        </h2>
        <Link
          to="/categories"
          className="text-xs font-medium text-primary hover:underline shrink-0"
        >
          {t('home.seeAll')}
        </Link>
      </div>

      {/* Scroll rail with edge fade */}
      <div className="relative -mx-4 sm:mx-0">
        <div
          className={cn(
            'flex gap-2 overflow-x-auto scrollbar-hide px-4 sm:px-0 sm:flex-wrap pb-1',
          )}
          style={{ scrollbarWidth: 'none' }}
        >
          {/* All */}
          <Link
            to="/categories"
            className={cn(
              baseChip,
              !selectedSlug
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-card text-foreground border-border hover:border-primary/50 hover:text-primary',
            )}
          >
            {t('common.all')}
          </Link>

          {sorted.map((category) => {
            const isSelected = selectedSlug === category.slug;
            const isFeatured = !!category.is_protected;
            const name = language === 'ar' ? category.name_ar : category.name_en;

            return (
              <Link
                key={category.id}
                to={`/categories/${category.slug}`}
                className={cn(
                  baseChip,
                  'relative overflow-visible',
                  isFeatured && 'ring-2 ring-primary ring-offset-2 ring-offset-background font-semibold pe-5',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : isFeatured
                      ? 'featured-chip bg-primary text-primary-foreground border-primary shadow-md hover:-translate-y-0.5 animate-featured-glow transition-transform'
                      : 'bg-card text-foreground border-border hover:border-primary/50 hover:text-primary',
                )}
              >
                {isFeatured && (
                  <>
                    <Pin
                      className="h-4 w-4 fill-current featured-star animate-featured-pulse"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute -top-2 -end-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold uppercase tracking-wide text-accent shadow-md animate-featured-pulse"
                      aria-hidden="true"
                    >
                      <Sparkles className="h-3 w-3" />
                    </span>
                  </>
                )}
                <span className="relative">{name}</span>
              </Link>
            );
          })}
        </div>

        {/* Edge fade hint (mobile only) — flips for RTL */}
        <div
          className={cn(
            'pointer-events-none absolute top-0 bottom-1 w-8 sm:hidden',
            isRTL ? 'left-0 bg-gradient-to-r' : 'right-0 bg-gradient-to-l',
            'from-background to-transparent',
          )}
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
