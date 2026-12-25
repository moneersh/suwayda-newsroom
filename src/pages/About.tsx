import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';

function useSettings() {
  return useQuery({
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
}

export default function About() {
  const { t } = useTranslation();

  return (
    <PublicLayout>
      <div className="container py-12">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold font-heading mb-4">{t('about.title')}</h1>
          <p className="text-xl text-muted-foreground mb-12">{t('about.subtitle')}</p>

          <section className="mb-12">
            <h2 className="text-2xl font-bold font-heading mb-4">{t('about.mission')}</h2>
            <p className="text-muted-foreground leading-relaxed">{t('about.missionText')}</p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-bold font-heading mb-4">{t('about.values')}</h2>
            <p className="text-muted-foreground leading-relaxed">{t('about.valuesText')}</p>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}

export function Contact() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { toast } = useToast();
  const { data: settings } = useSettings();

  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      toast({ title: isRTL ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill all required fields', variant: 'destructive' });
      return;
    }

    setSending(true);
    try {
      // Call edge function to forward to webhook
      const { error } = await supabase.functions.invoke('contact-webhook', {
        body: formData,
      });
      if (error) throw error;
      toast({ title: isRTL ? 'تم إرسال رسالتك بنجاح' : 'Message sent successfully!' });
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      toast({ title: isRTL ? 'حدث خطأ أثناء الإرسال' : 'Failed to send message', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const email = settings?.contact_email || 'contact@sna.com';
  const phone = settings?.contact_phone || '+1 234 567 890';
  const address = settings?.contact_address || 'Swaida';

  return (
    <PublicLayout>
      <div className="container py-12">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold font-heading mb-4">{t('contact.title')}</h1>
          <p className="text-xl text-muted-foreground mb-12">{t('contact.subtitle')}</p>

          <div className="grid md:grid-cols-3 gap-6 mb-12">
            <div className="p-6 rounded-xl bg-card border text-center">
              <Mail className="h-8 w-8 text-accent mx-auto mb-4" />
              <h3 className="font-semibold mb-2">{t('contact.email')}</h3>
              <a href={`mailto:${email}`} className="text-muted-foreground hover:text-accent text-sm">
                {email}
              </a>
            </div>
            <div className="p-6 rounded-xl bg-card border text-center">
              <Phone className="h-8 w-8 text-accent mx-auto mb-4" />
              <h3 className="font-semibold mb-2">{t('contact.phone')}</h3>
              <p className="text-muted-foreground text-sm">{phone}</p>
            </div>
            <div className="p-6 rounded-xl bg-card border text-center">
              <MapPin className="h-8 w-8 text-accent mx-auto mb-4" />
              <h3 className="font-semibold mb-2">{t('contact.address')}</h3>
              <p className="text-muted-foreground text-sm">{address}</p>
            </div>
          </div>

          {/* Contact Form */}
          <div className="bg-card border rounded-xl p-8">
            <h2 className="text-2xl font-bold font-heading mb-6">{t('contact.sendMessage')}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    {isRTL ? 'الاسم' : 'Name'} *
                  </label>
                  <Input
                    value={formData.name}
                    onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                    maxLength={100}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    {isRTL ? 'البريد الإلكتروني' : 'Email'} *
                  </label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
                    maxLength={255}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">
                  {isRTL ? 'الموضوع' : 'Subject'}
                </label>
                <Input
                  value={formData.subject}
                  onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))}
                  maxLength={200}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">
                  {isRTL ? 'الرسالة' : 'Message'} *
                </label>
                <Textarea
                  value={formData.message}
                  onChange={e => setFormData(p => ({ ...p, message: e.target.value }))}
                  rows={5}
                  maxLength={2000}
                  required
                />
              </div>
              <Button type="submit" disabled={sending} className="w-full md:w-auto">
                <Send className="h-4 w-4 me-2" />
                {sending
                  ? (isRTL ? 'جاري الإرسال...' : 'Sending...')
                  : t('contact.sendMessage')
                }
              </Button>
            </form>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
