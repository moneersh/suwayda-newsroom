import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Edit, Trash2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { TablePagination, paginate } from '@/components/cms/TablePagination';
import { useLanguage } from '@/contexts/LanguageContext';

export default function CMSTags() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name_en: '',
    name_ar: '',
    slug: '',
  });

  const { data: tags, isLoading } = useQuery({
    queryKey: ['cms-tags'],
    queryFn: async () => {
      const { data, error } = await supabase.from('tags').select('*').order('name_en');
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingId) {
        const { error } = await supabase.from('tags').update(formData).eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('tags').insert(formData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-tags'] });
      toast.success(t('cms.saveSuccess'));
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tags').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-tags'] });
      toast.success(t('cms.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormData({ name_en: '', name_ar: '', slug: '' });
    setEditingId(null);
    setIsOpen(false);
  };

  const handleEdit = (tag: any) => {
    setFormData({ name_en: tag.name_en, name_ar: tag.name_ar, slug: tag.slug });
    setEditingId(tag.id);
    setIsOpen(true);
  };

  const generateSlug = (name: string) => {
    return name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').trim();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-heading">{t('cms.tags')}</h1>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => resetForm()}>
              <Plus className="h-4 w-4 me-2" />
              {t('common.create')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingId ? t('common.edit') : t('common.create')} Tag
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Name (EN) *</Label>
                  <Input
                    value={formData.name_en}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        name_en: e.target.value,
                        slug: prev.slug || generateSlug(e.target.value),
                      }));
                    }}
                    required
                  />
                </div>
                <div>
                  <Label>Name (AR) *</Label>
                  <Input
                    value={formData.name_ar}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name_ar: e.target.value }))}
                    dir="rtl"
                    required
                  />
                </div>
              </div>
              <div>
                <Label>Slug *</Label>
                <Input
                  value={formData.slug}
                  onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={resetForm}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending && <Loader2 className="h-4 w-4 me-2 animate-spin" />}
                  {t('common.save')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name (EN)</TableHead>
              <TableHead>Name (AR)</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="text-end">{t('cms.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : tags?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No tags found
                </TableCell>
              </TableRow>
            ) : (
              paginate(tags || [], page, perPage).map((tag) => (
                <TableRow key={tag.id}>
                  <TableCell className="font-medium">{tag.name_en}</TableCell>
                  <TableCell dir="rtl">{tag.name_ar}</TableCell>
                  <TableCell className="text-muted-foreground">/{tag.slug}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(tag)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(tag.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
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
        totalItems={tags?.length || 0}
        perPage={perPage}
        onPageChange={setPage}
        isRTL={isRTL}
      />
    </div>
  );
}
