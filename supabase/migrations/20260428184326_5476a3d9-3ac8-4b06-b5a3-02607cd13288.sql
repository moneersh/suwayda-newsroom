
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pinned_order integer;

CREATE INDEX IF NOT EXISTS idx_posts_pinned
  ON public.posts(is_pinned, pinned_order)
  WHERE is_pinned = true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Public read videos'
  ) THEN
    CREATE POLICY "Public read videos" ON storage.objects
      FOR SELECT USING (bucket_id = 'videos');
  END IF;
END $$;
