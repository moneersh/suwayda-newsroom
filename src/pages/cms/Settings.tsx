import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import { Save, Mail, Phone, MapPin, Webhook } from 'lucide-react';

export default function CMSSettings() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value');
      if (error) throw error;
      const map: Record<string, string> = {};
      data?.forEach((s: any) => { map[s.key] = s.value || ''; });
      return map;
    },
  });

  const [form, setForm] = useState({
    contact_email: '',
    contact_phone: '',
    contact_address: '',
    contact_webhook_url: '',
  });

  useEffect(() => {
    if (settings) {
      setForm({
        contact_email: settings.contact_email || '',
        contact_phone: settings.contact_phone || '',
        contact_address: settings.contact_address || '',
        contact_webhook_url: settings.contact_webhook_url || '',
      });
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const entries = Object.entries(data);
      for (const [key, value] of entries) {
        const { error } = await supabase
          .from('site_settings')
          .update({ value, updated_at: new Date().toISOString() })
          .eq('key', key);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-settings'] });
      toast({ title: isRTL ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved successfully' });
    },
    onError: () => {
      toast({ title: isRTL ? 'فشل في حفظ الإعدادات' : 'Failed to save settings', variant: 'destructive' });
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-heading">{isRTL ? 'الإعدادات' : 'Settings'}</h1>
        <p className="text-muted-foreground">{isRTL ? 'إدارة إعدادات الموقع' : 'Manage site settings'}</p>
      </div>

      <form onSubmit={e => { e.preventDefault(); saveMutation.mutate(form); }} className="space-y-6">
        {/* Contact Info */}
        <Card>
          <CardHeader>
            <CardTitle>{isRTL ? 'معلومات الاتصال' : 'Contact Information'}</CardTitle>
            <CardDescription>
              {isRTL ? 'هذه المعلومات تظهر في صفحة الاتصال' : 'Displayed on the contact page'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">{t('contact.email')}</label>
                <Input
                  value={form.contact_email}
                  onChange={e => setForm(p => ({ ...p, contact_email: e.target.value }))}
                  placeholder="contact@example.com"
                  maxLength={255}
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">{t('contact.phone')}</label>
                <Input
                  value={form.contact_phone}
                  onChange={e => setForm(p => ({ ...p, contact_phone: e.target.value }))}
                  placeholder="+1 234 567 890"
                  maxLength={50}
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">{t('contact.address')}</label>
                <Input
                  value={form.contact_address}
                  onChange={e => setForm(p => ({ ...p, contact_address: e.target.value }))}
                  placeholder="Suwayda"
                  maxLength={200}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Webhook */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-5 w-5" />
              {isRTL ? 'Webhook نموذج الاتصال' : 'Contact Form Webhook'}
            </CardTitle>
            <CardDescription>
              {isRTL
                ? 'عند إرسال نموذج الاتصال، سيتم إرسال البيانات إلى هذا الرابط'
                : 'When the contact form is submitted, data will be sent to this URL'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              value={form.contact_webhook_url}
              onChange={e => setForm(p => ({ ...p, contact_webhook_url: e.target.value }))}
              placeholder="https://hooks.example.com/webhook"
              type="url"
              maxLength={500}
            />
          </CardContent>
        </Card>

        <Button type="submit" disabled={saveMutation.isPending}>
          <Save className="h-4 w-4 me-2" />
          {saveMutation.isPending
            ? (isRTL ? 'جاري الحفظ...' : 'Saving...')
            : t('common.save')
          }
        </Button>
      </form>
    </div>
  );
}
