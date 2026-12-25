
-- Create site_settings table for editable contact info and webhook
CREATE TABLE public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Everyone can read settings
CREATE POLICY "Settings are viewable by everyone"
  ON public.site_settings FOR SELECT TO public
  USING (true);

-- Only admins can manage settings
CREATE POLICY "Admins can manage settings"
  ON public.site_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Insert default settings
INSERT INTO public.site_settings (key, value) VALUES
  ('contact_email', 'contact@suwayda.com'),
  ('contact_phone', '+1 234 567 890'),
  ('contact_address', 'Suwayda'),
  ('contact_webhook_url', '');
