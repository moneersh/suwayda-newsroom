import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, Eye, Clock, CheckCircle, Users, TrendingUp, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

type TimeRange = '7d' | '30d' | 'all';

function getDateFilter(range: TimeRange): string | null {
  if (range === 'all') return null;
  const d = new Date();
  d.setDate(d.getDate() - (range === '7d' ? 7 : 30));
  return d.toISOString();
}

export default function CMSDashboard() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { language, isRTL } = useLanguage();
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const postsPerPage = 10;

  const { data: stats } = useQuery({
    queryKey: ['cms-stats'],
    queryFn: async () => {
      const [drafts, inReview, published] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact' }).eq('status', 'draft'),
        supabase.from('posts').select('id', { count: 'exact' }).eq('status', 'in_review'),
        supabase.from('posts').select('id', { count: 'exact' }).eq('status', 'published'),
      ]);
      return {
        drafts: drafts.count || 0,
        inReview: inReview.count || 0,
        published: published.count || 0,
        total: (drafts.count || 0) + (inReview.count || 0) + (published.count || 0),
      };
    },
  });

  // Analytics summary
  const { data: analyticsSummary } = useQuery({
    queryKey: ['cms-analytics-summary', timeRange],
    queryFn: async () => {
      const dateFilter = getDateFilter(timeRange);
      let query = supabase.from('post_views').select('id, visitor_id, viewed_at');
      if (dateFilter) query = query.gte('viewed_at', dateFilter);
      const { data, error } = await query;
      if (error || !data) return { totalViews: 0, uniqueVisitors: 0, viewsToday: 0 };

      const uniqueVisitors = new Set(data.map((v: any) => v.visitor_id)).size;
      const todayStr = new Date().toISOString().slice(0, 10);
      const viewsToday = data.filter((v: any) => v.viewed_at?.slice(0, 10) === todayStr).length;

      return { totalViews: data.length, uniqueVisitors, viewsToday };
    },
  });

  // Per-post analytics
  const { data: postAnalytics } = useQuery({
    queryKey: ['cms-post-analytics', timeRange],
    queryFn: async () => {
      const dateFilter = getDateFilter(timeRange);

      // Fetch all posts
      const { data: posts } = await supabase
        .from('posts')
        .select('id, title_en, title_ar, status, type, published_at')
        .order('published_at', { ascending: false });

      if (!posts) return [];

      // Fetch views
      let viewsQuery = supabase.from('post_views').select('post_id, visitor_id, viewed_at');
      if (dateFilter) viewsQuery = viewsQuery.gte('viewed_at', dateFilter);
      const { data: views } = await viewsQuery;

      // Group views by post
      const viewsByPost = new Map<string, { total: number; unique: Set<string>; lastViewed: string | null }>();
      (views || []).forEach((v: any) => {
        const entry = viewsByPost.get(v.post_id) || { total: 0, unique: new Set(), lastViewed: null };
        entry.total++;
        entry.unique.add(v.visitor_id);
        if (!entry.lastViewed || v.viewed_at > entry.lastViewed) entry.lastViewed = v.viewed_at;
        viewsByPost.set(v.post_id, entry);
      });

      return posts.map((p) => {
        const v = viewsByPost.get(p.id);
        return {
          id: p.id,
          title: language === 'ar' && p.title_ar ? p.title_ar : p.title_en,
          status: p.status,
          type: p.type,
          totalViews: v?.total || 0,
          uniqueVisitors: v?.unique.size || 0,
          lastViewed: v?.lastViewed || null,
        };
      }).sort((a, b) => b.totalViews - a.totalViews);
    },
  });

  const filteredPosts = (postAnalytics || []).filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filteredPosts.length / postsPerPage);
  const paginatedPosts = filteredPosts.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage
  );

  // Reset page when search changes
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading">{t('cms.overview')}</h1>
          <p className="text-muted-foreground">{profile?.display_name}</p>
        </div>
        <Link to="/cms/posts/new">
          <Button>{t('cms.newPost')}</Button>
        </Link>
      </div>

      {/* Post status cards */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.totalPosts')}</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.drafts')}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.drafts || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.inReview')}</CardTitle>
            <Eye className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.inReview || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.published')}</CardTitle>
            <CheckCircle className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.published || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Analytics summary cards */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold font-heading flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          {t('cms.postAnalytics')}
        </h2>
        <Select value={timeRange} onValueChange={(v) => setTimeRange(v as TimeRange)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">{t('cms.last7Days')}</SelectItem>
            <SelectItem value="30d">{t('cms.last30Days')}</SelectItem>
            <SelectItem value="all">{t('cms.allTime')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.totalViews')}</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsSummary?.totalViews || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.uniqueVisitors')}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsSummary?.uniqueVisitors || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{t('cms.viewsToday')}</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsSummary?.viewsToday || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Per-post table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{t('cms.postAnalytics')}</CardTitle>
            <Input
              placeholder={t('cms.searchPosts')}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="max-w-xs"
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('cms.postTitle')}</TableHead>
                <TableHead className="text-center">{t('cms.totalViewsCol')}</TableHead>
                <TableHead className="text-center">{t('cms.uniqueViewsCol')}</TableHead>
                <TableHead className="text-center">{t('cms.lastViewed')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedPosts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    {t('cms.noPostsFound')}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedPosts.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="font-medium max-w-[300px] truncate">
                      <Link to={`/cms/posts/${post.id}`} className="hover:text-accent transition-colors">
                        {post.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-center">{post.totalViews}</TableCell>
                    <TableCell className="text-center">{post.uniqueVisitors}</TableCell>
                    <TableCell className="text-center text-sm text-muted-foreground">
                      {post.lastViewed
                        ? format(new Date(post.lastViewed), 'PP', { locale: isRTL ? ar : enUS })
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t mt-4">
              <p className="text-sm text-muted-foreground">
                {isRTL
                  ? `${filteredPosts.length} من ${(currentPage - 1) * postsPerPage + 1}-${Math.min(currentPage * postsPerPage, filteredPosts.length)}`
                  : `${(currentPage - 1) * postsPerPage + 1}-${Math.min(currentPage * postsPerPage, filteredPosts.length)} of ${filteredPosts.length}`}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  {t('common.previous')}
                </Button>
                <span className="text-sm text-muted-foreground px-2">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  {t('common.next')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
