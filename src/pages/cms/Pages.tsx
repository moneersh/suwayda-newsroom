import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';
import { Save, FileText, ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { TablePagination, paginate } from '@/components/cms/TablePagination';
import { BlockEditor } from '@/components/page-builder/BlockEditor';
import { Block } from '@/components/page-builder/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

function parseBlocks(content: string): Block[] {
  if (!content) return [];
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Legacy HTML content — wrap in a text block
    if (content.trim()) {
      return [{ id: crypto.randomUUID(), type: 'text', data: { html: content } }];
    }
  }
  return [];
}

export default function CMSPages() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPage, setSelectedPage] = useState<string | null>(null);
  const [newPageOpen, setNewPageOpen] = useState(false);
  const [newSlug, setNewSlug] = useState('');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newTitleAr, setNewTitleAr] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 12;

  const createMutation = useMutation({
    mutationFn: async () => {
      const slug = newSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const { error } = await supabase.from('pages').insert({
        slug,
        title_en: newTitleEn.trim(),
        title_ar: newTitleAr.trim(),
        content_en: '[]',
        content_ar: '[]',
      });
      if (error) throw error;
      return slug;
    },
    onSuccess: (slug) => {
      queryClient.invalidateQueries({ queryKey: ['cms-pages'] });
      setNewPageOpen(false);
      setNewSlug('');
      setNewTitleEn('');
      setNewTitleAr('');
      setSelectedPage(slug);
      toast({ title: isRTL ? 'تم إنشاء الصفحة بنجاح' : 'Page created successfully' });
    },
    onError: () => {
      toast({ title: isRTL ? 'فشل في إنشاء الصفحة' : 'Failed to create page', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('pages').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-pages'] });
      toast({ title: isRTL ? 'تم حذف الصفحة' : 'Page deleted' });
    },
    onError: () => {
      toast({ title: isRTL ? 'فشل في حذف الصفحة' : 'Failed to delete page', variant: 'destructive' });
    },
  });

  const { data: pages, isLoading } = useQuery({
    queryKey: ['cms-pages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pages')
        .select('*')
        .order('slug');
      if (error) throw error;
      return data;
    },
  });

  if (!isAdmin) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        {isRTL ? 'الوصول مقيد للمسؤولين فقط' : 'Admin access only'}
      </div>
    );
  }

  if (isLoading) {
    return <div className="text-center py-12">{t('common.loading')}</div>;
  }

  const page = pages?.find(p => p.slug === selectedPage);

  if (selectedPage && page) {
    return (
      <PageEditor
        page={page}
        onBack={() => setSelectedPage(null)}
        isRTL={isRTL}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading">{isRTL ? 'الصفحات' : 'Pages'}</h1>
          <p className="text-muted-foreground">{isRTL ? 'إدارة محتوى الصفحات الثابتة' : 'Manage static page content'}</p>
        </div>
        <Dialog open={newPageOpen} onOpenChange={setNewPageOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 me-2" />
              {isRTL ? 'صفحة جديدة' : 'New Page'}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isRTL ? 'إنشاء صفحة جديدة' : 'Create New Page'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label>{isRTL ? 'المسار (slug)' : 'Slug'}</Label>
                <Input
                  value={newSlug}
                  onChange={e => setNewSlug(e.target.value)}
                  placeholder="e.g. faq"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label>{isRTL ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label>
                <Input
                  value={newTitleEn}
                  onChange={e => setNewTitleEn(e.target.value)}
                  placeholder="e.g. FAQ"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label>{isRTL ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label>
                <Input
                  value={newTitleAr}
                  onChange={e => setNewTitleAr(e.target.value)}
                  placeholder="e.g. الأسئلة الشائعة"
                  dir="rtl"
                  className="mt-1.5"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!newSlug.trim() || !newTitleEn.trim() || createMutation.isPending}
              >
                {createMutation.isPending ? (isRTL ? 'جاري الإنشاء...' : 'Creating...') : (isRTL ? 'إنشاء' : 'Create')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paginate(pages || [], currentPage, perPage).map(pg => (
          <Card
            key={pg.id}
            className="cursor-pointer hover:border-primary transition-colors group relative"
            onClick={() => setSelectedPage(pg.slug)}
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5 text-muted-foreground" />
                {isRTL ? pg.title_ar || pg.title_en : pg.title_en}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">/{pg.slug}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {isRTL ? 'آخر تحديث' : 'Last updated'}: {new Date(pg.updated_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
              </p>
            </CardContent>
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 end-2 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(isRTL ? 'هل أنت متأكد من حذف هذه الصفحة؟' : 'Are you sure you want to delete this page?')) {
                  deleteMutation.mutate(pg.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </Card>
        ))}
      </div>

      <TablePagination
        page={currentPage}
        totalItems={pages?.length || 0}
        perPage={perPage}
        onPageChange={setCurrentPage}
        isRTL={isRTL}
      />
    </div>
  );
}

function PageEditor({ page, onBack, isRTL }: { page: any; onBack: () => void; isRTL: boolean }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [titleEn, setTitleEn] = useState(page.title_en || '');
  const [titleAr, setTitleAr] = useState(page.title_ar || '');
  const [blocksEn, setBlocksEn] = useState<Block[]>(() => parseBlocks(page.content_en));
  const [blocksAr, setBlocksAr] = useState<Block[]>(() => parseBlocks(page.content_ar));

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('pages')
        .update({
          title_en: titleEn,
          title_ar: titleAr,
          content_en: JSON.stringify(blocksEn),
          content_ar: JSON.stringify(blocksAr),
          updated_at: new Date().toISOString(),
        })
        .eq('id', page.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-pages'] });
      queryClient.invalidateQueries({ queryKey: ['page'] });
      toast({ title: isRTL ? 'تم حفظ الصفحة بنجاح' : 'Page saved successfully' });
    },
    onError: () => {
      toast({ title: isRTL ? 'فشل في حفظ الصفحة' : 'Failed to save page', variant: 'destructive' });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ChevronLeft className="h-4 w-4 me-1" />
          {t('common.back')}
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold font-heading">
            {isRTL ? page.title_ar || page.title_en : page.title_en}
          </h1>
          <p className="text-muted-foreground text-sm">/{page.slug}</p>
        </div>
        <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          <Save className="h-4 w-4 me-2" />
          {saveMutation.isPending ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : t('common.save')}
        </Button>
      </div>

      <Tabs defaultValue="en">
        <TabsList>
          <TabsTrigger value="en">{t('cms.english')}</TabsTrigger>
          <TabsTrigger value="ar">{t('cms.arabic')}</TabsTrigger>
        </TabsList>

        <TabsContent value="en" className="space-y-4 mt-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">{t('cms.title')}</label>
            <Input
              value={titleEn}
              onChange={e => setTitleEn(e.target.value)}
              maxLength={200}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'محتوى الصفحة' : 'Page Content'}</label>
            <BlockEditor
              blocks={blocksEn}
              onChange={setBlocksEn}
              isRTL={false}
              dir="ltr"
            />
          </div>
        </TabsContent>

        <TabsContent value="ar" className="space-y-4 mt-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">{t('cms.title')}</label>
            <Input
              value={titleAr}
              onChange={e => setTitleAr(e.target.value)}
              dir="rtl"
              maxLength={200}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'محتوى الصفحة' : 'Page Content'}</label>
            <BlockEditor
              blocks={blocksAr}
              onChange={setBlocksAr}
              isRTL={true}
              dir="rtl"
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
