import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RichTextEditor } from '@/components/editor/RichTextEditor';
import { ImageUpload } from '@/components/editor/ImageUpload';
import { ArrowLeft, Save, Send, CheckCircle, Loader2, AlertCircle, Check, Pin } from 'lucide-react';
import { toast } from 'sonner';

export default function PostEditor() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { user, canPublish } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const isEditing = !!id;

  const [formData, setFormData] = useState({
    type: 'article' as 'article' | 'breaking',
    title_en: '',
    title_ar: '',
    slug: '',
    excerpt_en: '',
    excerpt_ar: '',
    content_en: '',
    content_ar: '',
    featured_image_path: null as string | null,
    category_id: null as string | null,
    status: 'draft' as 'draft' | 'in_review' | 'published',
    is_pinned: false,
  });

  const [activeTab, setActiveTab] = useState('english');

  // Fetch existing post if editing
  const { data: existingPost, isLoading: loadingPost } = useQuery({
    queryKey: ['post', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: isEditing,
  });

  // Fetch categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*').order('name_en');
      if (error) throw error;
      return data;
    },
  });

  // Load existing post data
  useEffect(() => {
    if (existingPost) {
      // Map legacy types to article so editor still works
      const safeType = (existingPost.type === 'article' || existingPost.type === 'breaking')
        ? existingPost.type
        : 'article';
      setFormData({
        type: safeType as 'article' | 'breaking',
        title_en: existingPost.title_en,
        title_ar: existingPost.title_ar || '',
        slug: existingPost.slug,
        excerpt_en: existingPost.excerpt_en || '',
        excerpt_ar: existingPost.excerpt_ar || '',
        content_en: existingPost.content_en || '',
        content_ar: existingPost.content_ar || '',
        featured_image_path: existingPost.featured_image_path,
        category_id: existingPost.category_id,
        status: existingPost.status as any,
        is_pinned: (existingPost as any).is_pinned ?? false,
      });
    }
  }, [existingPost]);

  // Generate slug from title
  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  };

  const handleTitleChange = (value: string, field: 'title_en' | 'title_ar') => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'title_en' && !isEditing) {
        updated.slug = generateSlug(value);
      }
      return updated;
    });
  };

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (status: 'draft' | 'in_review' | 'published') => {
      const postData = {
        ...formData,
        status,
        author_id: user?.id,
        published_at: status === 'published' ? new Date().toISOString() : null,
      };

      if (isEditing) {
        const { error } = await supabase
          .from('posts')
          .update(postData)
          .eq('id', id);
        if (error) throw error;
        return id;
      } else {
        const { data, error } = await supabase
          .from('posts')
          .insert(postData)
          .select()
          .single();
        if (error) throw error;
        return data.id;
      }
    },
    onSuccess: (_, status) => {
      queryClient.invalidateQueries({ queryKey: ['cms-posts'] });
      toast.success(
        status === 'published'
          ? t('cms.publishSuccess')
          : status === 'in_review'
          ? t('cms.submitSuccess')
          : t('cms.saveSuccess')
      );
      navigate('/cms/posts');
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const isEnglishComplete = formData.title_en && formData.excerpt_en;
  const isArabicComplete = formData.title_ar && formData.excerpt_ar;

  if (loadingPost) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/cms/posts')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold font-heading">
            {isEditing ? t('cms.editPost') : t('cms.newPost')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => saveMutation.mutate('draft')}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 me-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 me-2" />
            )}
            {t('cms.saveDraft')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => saveMutation.mutate('in_review')}
            disabled={saveMutation.isPending}
          >
            <Send className="h-4 w-4 me-2" />
            {t('cms.submitReview')}
          </Button>
          {canPublish && (
            <Button
              onClick={() => saveMutation.mutate('published')}
              disabled={saveMutation.isPending}
            >
              <CheckCircle className="h-4 w-4 me-2" />
              {t('cms.publish')}
            </Button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Post Type */}
          <Card>
            <CardHeader>
              <CardTitle>{t('cms.postType')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                {(['article', 'breaking'] as const).map((type) => (
                  <Button
                    key={type}
                    type="button"
                    variant={formData.type === type ? 'default' : 'outline'}
                    onClick={() => setFormData((prev) => ({ ...prev, type }))}
                    disabled={isEditing}
                  >
                    {t(`content.${type}`)}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                {isRTL
                  ? 'يمكنك إضافة الفيديو والصور داخل محتوى المقال.'
                  : 'You can embed videos and images inside the article content.'}
              </p>
            </CardContent>
          </Card>

          {/* Bilingual Content */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t('cms.content')}</CardTitle>
                <div className="flex gap-2">
                  <Badge variant={isEnglishComplete ? 'default' : 'secondary'} className="gap-1">
                    {isEnglishComplete ? <Check className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                    EN
                  </Badge>
                  <Badge variant={isArabicComplete ? 'default' : 'secondary'} className="gap-1">
                    {isArabicComplete ? <Check className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                    AR
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-4">
                  <TabsTrigger value="english">{t('cms.english')}</TabsTrigger>
                  <TabsTrigger value="arabic">{t('cms.arabic')}</TabsTrigger>
                </TabsList>

                <TabsContent value="english" className="space-y-4">
                  <div>
                    <Label htmlFor="title_en">{t('cms.title')} (EN) *</Label>
                    <Input
                      id="title_en"
                      value={formData.title_en}
                      onChange={(e) => handleTitleChange(e.target.value, 'title_en')}
                      placeholder="Enter title in English"
                    />
                  </div>
                  <div>
                    <Label htmlFor="excerpt_en">{t('cms.excerpt')} (EN)</Label>
                    <Textarea
                      id="excerpt_en"
                      value={formData.excerpt_en}
                      onChange={(e) => setFormData((prev) => ({ ...prev, excerpt_en: e.target.value }))}
                      placeholder="Brief summary of the content"
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label>{t('cms.content')} (EN)</Label>
                    {isEditing && loadingPost ? (
                      <div className="border rounded-lg min-h-[300px] flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <RichTextEditor
                        content={formData.content_en}
                        onChange={(content) => setFormData((prev) => ({ ...prev, content_en: content }))}
                        dir="ltr"
                      />
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="arabic" className="space-y-4">
                  <div>
                    <Label htmlFor="title_ar">{t('cms.title')} (AR)</Label>
                    <Input
                      id="title_ar"
                      value={formData.title_ar}
                      onChange={(e) => handleTitleChange(e.target.value, 'title_ar')}
                      placeholder="أدخل العنوان بالعربية"
                      dir="rtl"
                    />
                  </div>
                  <div>
                    <Label htmlFor="excerpt_ar">{t('cms.excerpt')} (AR)</Label>
                    <Textarea
                      id="excerpt_ar"
                      value={formData.excerpt_ar}
                      onChange={(e) => setFormData((prev) => ({ ...prev, excerpt_ar: e.target.value }))}
                      placeholder="ملخص موجز للمحتوى"
                      rows={3}
                      dir="rtl"
                    />
                  </div>
                  <div>
                    <Label>{t('cms.content')} (AR)</Label>
                    {isEditing && loadingPost ? (
                      <div className="border rounded-lg min-h-[300px] flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <RichTextEditor
                        content={formData.content_ar}
                        onChange={(content) => setFormData((prev) => ({ ...prev, content_ar: content }))}
                        dir="rtl"
                      />
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Slug */}
          <Card>
            <CardHeader>
              <CardTitle>{t('cms.slug')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                value={formData.slug}
                onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="post-url-slug"
              />
              <p className="text-xs text-muted-foreground mt-2">
                /post/{formData.slug || 'your-post-slug'}
              </p>
            </CardContent>
          </Card>

          {/* Featured Image */}
          <Card>
            <CardHeader>
              <CardTitle>{t('cms.featuredImage')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ImageUpload
                value={formData.featured_image_path || undefined}
                onChange={(path) => setFormData((prev) => ({ ...prev, featured_image_path: path }))}
              />
            </CardContent>
          </Card>

          {/* Category */}
          <Card>
            <CardHeader>
              <CardTitle>{t('cms.category')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Select
                value={formData.category_id || ''}
                onValueChange={(v) => setFormData((prev) => ({ ...prev, category_id: v || null }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('cms.selectCategory')} />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {isRTL ? cat.name_ar : cat.name_en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Pin to homepage */}
          {canPublish && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Pin className="h-4 w-4" />
                  {isRTL ? 'التثبيت' : 'Homepage'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="pin-switch" className="text-sm font-medium">
                      {isRTL ? 'تثبيت في الرئيسية' : 'Pin to homepage'}
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      {isRTL
                        ? 'الأخبار المثبّتة تظهر أولاً في الصفحة الرئيسية.'
                        : 'Pinned posts appear first on the homepage.'}
                    </p>
                  </div>
                  <Switch
                    id="pin-switch"
                    checked={formData.is_pinned}
                    onCheckedChange={(v) => setFormData((prev) => ({ ...prev, is_pinned: v }))}
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
