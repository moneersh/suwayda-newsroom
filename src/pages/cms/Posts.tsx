import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Edit, Trash2, Eye, Send, CheckCircle, Copy, Pin, PinOff } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useState } from 'react';
import { toast } from 'sonner';
import { TablePagination, paginate } from '@/components/cms/TablePagination';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function CMSPosts() {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const { canPublish, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 15;

  const statusFilter = searchParams.get('status') || 'all';
  const typeFilter = searchParams.get('type') || 'all';

  const { data: posts, isLoading, refetch } = useQuery({
    queryKey: ['cms-posts', statusFilter, typeFilter, search],
    queryFn: async () => {
      let query = supabase
        .from('posts')
        .select(`*, category:categories(*), author:profiles(*)`)
        .order('updated_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter as 'draft' | 'in_review' | 'published');
      }
      if (typeFilter !== 'all') {
        query = query.eq('type', typeFilter as 'article' | 'video' | 'gallery');
      }
      if (search) {
        query = query.or(`title_en.ilike.%${search}%,title_ar.ilike.%${search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const postIds = (posts || []).map((p: any) => p.id);
  const { data: viewsByPost } = useQuery({
    queryKey: ['cms-posts-views', postIds.join(',')],
    enabled: postIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('post_views')
        .select('post_id, visitor_id')
        .in('post_id', postIds);
      if (error) throw error;
      const map = new Map<string, Set<string>>();
      (data || []).forEach((v: any) => {
        const set = map.get(v.post_id) || new Set();
        set.add(v.visitor_id);
        map.set(v.post_id, set);
      });
      const counts: Record<string, number> = {};
      map.forEach((set, id) => { counts[id] = set.size; });
      return counts;
    },
  });

  const handleStatusChange = async (postId: string, newStatus: string) => {
    const updates: any = { status: newStatus };
    if (newStatus === 'published') {
      updates.published_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('posts')
      .update(updates)
      .eq('id', postId);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success(
        newStatus === 'published' 
          ? t('cms.publishSuccess') 
          : newStatus === 'in_review' 
            ? t('cms.submitSuccess') 
            : t('cms.saveSuccess')
      );
      refetch();
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;

    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', deleteId);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success(t('cms.deleteSuccess'));
      refetch();
    }
    setDeleteId(null);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      draft: 'status-draft',
      in_review: 'status-in-review',
      published: 'status-published',
    };
    const labels: Record<string, string> = {
      draft: t('status.draft'),
      in_review: t('status.inReview'),
      published: t('status.published'),
    };
    return <Badge className={variants[status]}>{labels[status]}</Badge>;
  };

  const getTypeBadge = (type: string) => {
    const labels: Record<string, string> = {
      article: t('content.article'),
      video: t('content.video'),
      gallery: t('content.gallery'),
      breaking: t('content.breaking'),
    };
    return <Badge variant="outline">{labels[type] || type}</Badge>;
  };

  const isBreakingExpired = (post: any) => {
    if (post.type !== 'breaking' || post.status !== 'published') return false;
    if (!post.published_at) return false;
    return new Date(post.published_at) < new Date(Date.now() - 24 * 60 * 60 * 1000);
  };

  const handleClone = async (post: any) => {
    const cloneData = {
      type: post.type,
      title_en: post.title_en,
      title_ar: post.title_ar,
      slug: `${post.slug}-${Date.now()}`,
      excerpt_en: post.excerpt_en,
      excerpt_ar: post.excerpt_ar,
      content_en: post.content_en,
      content_ar: post.content_ar,
      featured_image_path: post.featured_image_path,
      category_id: post.category_id,
      author_id: user?.id,
      status: 'draft' as const,
    };
    const { error } = await supabase.from('posts').insert(cloneData);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(isRTL ? 'تم نسخ الخبر كمسودة جديدة' : 'Cloned as new draft');
      refetch();
    }
  };

  const handleTogglePin = async (post: any) => {
    const { error } = await supabase
      .from('posts')
      .update({ is_pinned: !post.is_pinned })
      .eq('id', post.id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(
        !post.is_pinned
          ? (isRTL ? 'تم تثبيت الخبر' : 'Post pinned')
          : (isRTL ? 'تم إلغاء التثبيت' : 'Post unpinned')
      );
      refetch();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold font-heading">{t('cms.posts')}</h1>
        <Link to="/cms/posts/new">
          <Button>
            <Plus className="h-4 w-4 me-2" />
            {t('cms.newPost')}
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('cms.searchPosts')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-10"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setSearchParams({ ...Object.fromEntries(searchParams), status: v })}
        >
          <SelectTrigger className="w-full md:w-40">
            <SelectValue placeholder={t('cms.filterByStatus')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            <SelectItem value="draft">{t('status.draft')}</SelectItem>
            <SelectItem value="in_review">{t('status.inReview')}</SelectItem>
            <SelectItem value="published">{t('status.published')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={typeFilter}
          onValueChange={(v) => setSearchParams({ ...Object.fromEntries(searchParams), type: v })}
        >
          <SelectTrigger className="w-full md:w-40">
            <SelectValue placeholder={t('cms.filterByType')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            <SelectItem value="article">{t('content.article')}</SelectItem>
            <SelectItem value="breaking">{t('content.breaking')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Posts Table */}
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('cms.title')}</TableHead>
              <TableHead>{isRTL ? 'التصنيف' : 'Category'}</TableHead>
              <TableHead>{t('status.draft')}</TableHead>
              <TableHead>{t('cms.author')}</TableHead>
              <TableHead>{isRTL ? 'المشاهدات' : 'Views'}</TableHead>
              <TableHead>{t('common.updated')}</TableHead>
              <TableHead className="text-end">{t('cms.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  {t('common.loading')}
                </TableCell>
              </TableRow>
            ) : posts?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {t('cms.noPostsFound')}
                </TableCell>
              </TableRow>
            ) : (
              paginate(posts || [], page, perPage).map((post) => (
                <TableRow key={post.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium line-clamp-1">
                        {language === 'ar' && post.title_ar ? post.title_ar : post.title_en}
                      </p>
                      <p className="text-xs text-muted-foreground">/{post.slug}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <span>
                        {post.category
                          ? (language === 'ar' && post.category.name_ar ? post.category.name_ar : post.category.name_en)
                          : '—'}
                      </span>
                      {isBreakingExpired(post) && (
                        <Badge variant="secondary" className="text-xs">{isRTL ? 'منتهي' : 'Expired'}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(post.status)}
                      {post.is_pinned && (
                        <Badge variant="secondary" className="gap-1">
                          <Pin className="h-3 w-3" />
                          {isRTL ? 'مثبّت' : 'Pinned'}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{post.author?.display_name || '-'}</TableCell>
                  <TableCell className="text-sm">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" />
                      {viewsByPost?.[post.id] ?? 0}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(new Date(post.updated_at), 'PP', { locale: isRTL ? ar : enUS })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/cms/posts/${post.id}`}>
                        <Button variant="ghost" size="icon" title={t('common.edit')}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </Link>
                      {canPublish && post.status === 'published' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={post.is_pinned ? (isRTL ? 'إلغاء التثبيت' : 'Unpin') : (isRTL ? 'تثبيت في الرئيسية' : 'Pin to homepage')}
                          onClick={() => handleTogglePin(post)}
                        >
                          {post.is_pinned ? <PinOff className="h-4 w-4 text-accent" /> : <Pin className="h-4 w-4" />}
                        </Button>
                      )}
                      {post.status === 'draft' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={t('cms.submitReview')}
                          onClick={() => handleStatusChange(post.id, 'in_review')}
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      )}
                      {post.status === 'in_review' && canPublish && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={t('cms.publish')}
                          onClick={() => handleStatusChange(post.id, 'published')}
                        >
                          <CheckCircle className="h-4 w-4 text-success" />
                        </Button>
                      )}
                      {isBreakingExpired(post) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={isRTL ? 'نسخ وإعادة نشر' : 'Clone & Republish'}
                          onClick={() => handleClone(post)}
                        >
                          <Copy className="h-4 w-4 text-info" />
                        </Button>
                      )}
                      {canPublish && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={t('common.delete')}
                          onClick={() => setDeleteId(post.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={page}
        totalItems={posts?.length || 0}
        perPage={perPage}
        onPageChange={setPage}
        isRTL={isRTL}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('cms.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {isRTL 
                ? 'هذا الإجراء لا يمكن التراجع عنه.' 
                : 'This action cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
