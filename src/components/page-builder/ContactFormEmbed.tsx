import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function ContactFormEmbed({ isRTL }: { isRTL: boolean }) {
  const { toast } = useToast();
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
      const { error } = await supabase.functions.invoke('contact-webhook', { body: formData });
      if (error) throw error;
      toast({ title: isRTL ? 'تم إرسال رسالتك بنجاح' : 'Message sent successfully!' });
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch {
      toast({ title: isRTL ? 'حدث خطأ أثناء الإرسال' : 'Failed to send message', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-card border rounded-xl p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'الاسم' : 'Name'} *</label>
            <Input value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} required />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'البريد الإلكتروني' : 'Email'} *</label>
            <Input type="email" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} required />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'الموضوع' : 'Subject'}</label>
          <Input value={formData.subject} onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">{isRTL ? 'الرسالة' : 'Message'} *</label>
          <Textarea value={formData.message} onChange={e => setFormData(p => ({ ...p, message: e.target.value }))} rows={5} required />
        </div>
        <Button type="submit" disabled={sending}>
          <Send className="h-4 w-4 me-2" />
          {sending ? (isRTL ? 'جاري الإرسال...' : 'Sending...') : (isRTL ? 'إرسال' : 'Send Message')}
        </Button>
      </form>
    </div>
  );
}
