
CREATE TABLE public.pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title_en text NOT NULL DEFAULT '',
  title_ar text NOT NULL DEFAULT '',
  content_en text NOT NULL DEFAULT '',
  content_ar text NOT NULL DEFAULT '',
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;

-- Everyone can read pages
CREATE POLICY "Pages are viewable by everyone"
  ON public.pages FOR SELECT TO public
  USING (true);

-- Only admins can manage pages
CREATE POLICY "Admins can manage pages"
  ON public.pages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Seed default pages
INSERT INTO public.pages (slug, title_en, title_ar, content_en, content_ar) VALUES
  ('about', 'About Sweidana', 'عن سويدانا',
   '<h2>Our Mission</h2><p>We are committed to delivering accurate, unbiased, and timely news to our readers. Our team of dedicated journalists works around the clock to bring you the stories that matter.</p><h2>Our Values</h2><p>Integrity, accuracy, and commitment to truth are at the core of everything we do.</p>',
   '<h2>مهمتنا</h2><p>نحن ملتزمون بتقديم أخبار دقيقة وغير متحيزة وفي الوقت المناسب لقرائنا. يعمل فريقنا من الصحفيين المتفانين على مدار الساعة لتقديم القصص التي تهمك.</p><h2>قيمنا</h2><p>النزاهة والدقة والالتزام بالحقيقة هي جوهر كل ما نقوم به.</p>'),
  ('privacy', 'Privacy Policy', 'سياسة الخصوصية',
   '<p>We respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you visit our website.</p><h2>Information Collection</h2><p>We collect information that you voluntarily provide through contact forms or site registration.</p>',
   '<p>نحن نحترم خصوصيتك ونلتزم بحماية بياناتك الشخصية. توضح سياسة الخصوصية هذه كيفية جمع معلوماتك واستخدامها وحمايتها عند زيارتك لموقعنا.</p><h2>جمع المعلومات</h2><p>نقوم بجمع المعلومات التي تقدمها طوعاً من خلال نماذج الاتصال أو التسجيل في الموقع.</p>'),
  ('terms', 'Terms of Service', 'الشروط والأحكام',
   '<p>By using this website, you agree to comply with the following terms and conditions. Please read them carefully before using our services.</p><h2>Content Usage</h2><p>All content published on this website is protected by intellectual property rights. No content may be copied or republished without prior permission.</p>',
   '<p>باستخدامك لهذا الموقع، فإنك توافق على الالتزام بالشروط والأحكام التالية. يرجى قراءتها بعناية قبل استخدام خدماتنا.</p><h2>استخدام المحتوى</h2><p>جميع المحتويات المنشورة على هذا الموقع محمية بحقوق الملكية الفكرية. لا يجوز نسخ أو إعادة نشر أي محتوى دون إذن مسبق.</p>');
