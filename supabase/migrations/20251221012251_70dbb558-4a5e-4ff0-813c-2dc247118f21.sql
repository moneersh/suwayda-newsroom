-- Fix #1: post_tags RLS bypass - Restrict tag management to post owners, editors, and admins
DROP POLICY IF EXISTS "Authenticated users can manage post tags" ON post_tags;

CREATE POLICY "Authors, editors and admins can manage post tags" ON post_tags
  FOR ALL TO authenticated USING (
    EXISTS (
      SELECT 1 FROM posts p
      WHERE p.id = post_tags.post_id
      AND (
        p.author_id = auth.uid() OR
        has_role(auth.uid(), 'editor') OR
        has_role(auth.uid(), 'admin')
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM posts p
      WHERE p.id = post_id
      AND (
        p.author_id = auth.uid() OR
        has_role(auth.uid(), 'editor') OR
        has_role(auth.uid(), 'admin')
      )
    )
  );

-- Fix #2: Storage update policies - Restrict updates to file owners and admins/editors
DROP POLICY IF EXISTS "Authenticated users can update their uploads" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update their videos" ON storage.objects;

-- Users can only update their own uploads
CREATE POLICY "Users can update their own uploads" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'public_media' AND
    (auth.uid())::text = owner_id::text
  );

CREATE POLICY "Users can update their own videos" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'videos' AND
    (auth.uid())::text = owner_id::text
  );

-- Editors and admins can update any media
CREATE POLICY "Editors and admins can update any media" ON storage.objects
  FOR UPDATE TO authenticated USING (
    (bucket_id = 'public_media' OR bucket_id = 'videos') AND
    (has_role(auth.uid(), 'editor') OR has_role(auth.uid(), 'admin'))
  );