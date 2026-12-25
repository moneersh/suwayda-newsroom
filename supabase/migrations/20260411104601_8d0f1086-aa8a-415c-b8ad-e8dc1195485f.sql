
CREATE TABLE public.post_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  visitor_id text NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_post_views_post_id ON public.post_views(post_id);
CREATE INDEX idx_post_views_viewed_at ON public.post_views(viewed_at);
CREATE UNIQUE INDEX idx_post_views_unique ON public.post_views(post_id, visitor_id);

ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert views" ON public.post_views FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Authenticated users can read views" ON public.post_views FOR SELECT TO authenticated USING (true);
