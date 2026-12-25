

---

### **1\. Database Entity-Relationship Overview**

```
       [auth.users] (Supabase Auth)
          ▲       ▲
   (1:1)  │       │ (1:N)
   ┌──────┴──┐  ┌─┴──────────┐
   │profiles │  │ user_roles │
   └────┬────┘  └────────────┘
        │ (1:N author)
        ▼
     [posts] ◄──────────────────┐ (N:1 category)
        │                       │
        ├─► [gallery_items]     │
        │    (1:N photos)       │
        │                  [categories] ◄─┐
        ├─► [post_views]        ▲         │ (1:N self-hierarchy)
        │    (1:N analytics)    └─────────┘
        │
        └─► [post_tags] ◄── [tags]
             (M:N junction)

Standalone Tables:
 - [pages]         (Static/custom pages: about, terms, etc.)
 - [site_settings] (Key-value site config: email, phone, webhook)
```

---

### **2\. Complete SQL Creation Script**

Run this script in the SQL editor to recreate all enums, tables, constraints, indexes, and triggers from scratch.

```
-- =============================================================================
-- 1. ENUMS
-- =============================================================================

CREATE TYPE public.app_role AS ENUM ('admin', 'editor', 'journalist');
CREATE TYPE public.post_status AS ENUM ('draft', 'in_review', 'published');
CREATE TYPE public.post_type AS ENUM ('article', 'video', 'gallery', 'breaking');

-- =============================================================================
-- 2. USER MANAGEMENT & AUTH PROFILES
-- =============================================================================

-- User roles separated from profiles for security
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role public.app_role NOT NULL DEFAULT 'journalist',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Public profile matching auth.users
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================================================
-- 3. TAXONOMY (CATEGORIES & TAGS)
-- =============================================================================

-- Hierarchical bilingual categories (supports parent/child trees & protected status)
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description_en TEXT,
    description_ar TEXT,
    parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    sort_order INTEGER DEFAULT 0,
    is_protected BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Bilingual tags
CREATE TABLE public.tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================================================
-- 4. CONTENT (POSTS, GALLERIES, JUNCTIONS)
-- =============================================================================

-- Unified posts table for articles, videos, galleries, and breaking news
CREATE TABLE public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type public.post_type NOT NULL DEFAULT 'article',
    slug TEXT UNIQUE NOT NULL,
    status public.post_status NOT NULL DEFAULT 'draft',
    author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    title_en TEXT NOT NULL,
    title_ar TEXT,
    excerpt_en TEXT,
    excerpt_ar TEXT,
    content_en TEXT,
    content_ar TEXT,
    featured_image_path TEXT,
    gallery_cover_image_path TEXT,
    video_url TEXT,
    video_storage_path TEXT,
    location TEXT,
    source_credit TEXT,
    view_count INTEGER DEFAULT 0,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    pinned_order INTEGER,
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Index for fast homepage retrieval of pinned posts
CREATE INDEX idx_posts_pinned ON public.posts(is_pinned, pinned_order) WHERE is_pinned = true;

-- Many-to-Many junction between posts and tags
CREATE TABLE public.post_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
    tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (post_id, tag_id)
);

-- Child images for posts with photo galleries
CREATE TABLE public.gallery_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
    image_path TEXT NOT NULL,
    caption_en TEXT,
    caption_ar TEXT,
    credit TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================================================
-- 5. ANALYTICS (UNIQUE POST VIEWS)
-- =============================================================================

CREATE TABLE public.post_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
    visitor_id TEXT NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_post_views_post_id ON public.post_views(post_id);
CREATE INDEX idx_post_views_viewed_at ON public.post_views(viewed_at);
CREATE UNIQUE INDEX idx_post_views_unique ON public.post_views(post_id, visitor_id);

-- =============================================================================
-- 6. STANDALONE CMS TABLES (PAGES & SITE SETTINGS)
-- =============================================================================

-- Static custom pages (About, Privacy Policy, Terms)
CREATE TABLE public.pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title_en TEXT NOT NULL DEFAULT '',
    title_ar TEXT NOT NULL DEFAULT '',
    content_en TEXT NOT NULL DEFAULT '',
    content_ar TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Key-value settings store
CREATE TABLE public.site_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================================================
-- 7. FUNCTIONS & TRIGGERS
-- =============================================================================

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_pages_updated_at
  BEFORE UPDATE ON public.pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Check user role securely inside RLS policies
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Get highest role for a user
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS public.app_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1;
$$;

-- Aggregate distinct unique visitor count for an article
CREATE OR REPLACE FUNCTION public.get_post_unique_views(_post_id UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(DISTINCT visitor_id)::INTEGER
  FROM public.post_views
  WHERE post_id = _post_id;
$$;

-- Prevent accidental deletion of protected categories (e.g., Tammuz/July)
CREATE OR REPLACE FUNCTION public.prevent_protected_category_delete()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.is_protected = true THEN
    RAISE EXCEPTION 'Cannot delete protected category: %', OLD.name_en
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_prevent_protected_category_delete
  BEFORE DELETE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.prevent_protected_category_delete();
```

---

### **3\. Table Relationships Explained**

| Relationship | Type | How it Works | Deletion Behavior |
| :---- | :---- | :---- | :---- |
| **`auth.users` ↔ `profiles`** | One-to-One | Every authenticated user has exactly one profile row sharing the exact same UUID. | `ON DELETE CASCADE`: Deleting the auth user removes their public profile. |
| **`auth.users` ↔ `user_roles`** | One-to-Many | A user can hold roles (`admin`, `editor`, or `journalist`). Protected by a unique constraint on `(user_id, role)`. | `ON DELETE CASCADE`: Deleting the user removes their role privileges. |
| **`profiles` ↔ `posts`** | One-to-Many | An author (`profiles.id`) writes many posts (`posts.author_id`). | `ON DELETE SET NULL`: If an author is removed, their published posts remain, with `author_id` set to NULL. |
| **`categories` ↔ `categories`** | One-to-Many (Self-Reference) | Hierarchical navigation. Parent categories (e.g., *News Content*) have `parent_id = NULL`; subcategories point to their parent via `parent_id`. | `ON DELETE SET NULL`: Deleting a parent category unlinks children rather than destroying them. |
| **`categories` ↔ `posts`** | One-to-Many | Each post belongs to at most one primary category (`posts.category_id`). | `ON DELETE SET NULL`: Deleting a category unassigns it from articles without deleting the articles. |
| **`posts` ↔ `tags`** *(via `post_tags`)* | Many-to-Many | An article can have multiple topic tags, and a tag can label multiple articles. Handled through the `post_tags` junction table. | `ON DELETE CASCADE`: Deleting a post or tag removes the connecting link row automatically. |
| **`posts` ↔ `gallery_items`** | One-to-Many | For posts containing a photo gallery, individual pictures and captions are stored in `gallery_items` referencing `post_id`. | `ON DELETE CASCADE`: Deleting the gallery post deletes all its image rows. |
| **`posts` ↔ `post_views`** | One-to-Many | Stores visitor fingerprint IDs per post view. Deduplicated via `UNIQUE (post_id, visitor_id)`. | `ON DELETE CASCADE`: Removing a post purges its view telemetry. |
| **`pages` & `site_settings`** | Standalone | Unrelated to posts; store flat singleton configuration and static editorial pages. | N/A |

---

### **4\. Realistic Example Data for Every Table**

Here is sample data showing how each table is populated in the real newsroom:

#### **1\. `profiles`**

```
INSERT INTO public.profiles (id, display_name, avatar_url, bio)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'Zayd Al-Atrash',
  'https://swaidanews.com/avatars/zayd.jpg',
  'Senior field journalist covering local news and heritage in Sweida.'
);
```

#### **2\. `user_roles`**

```
INSERT INTO public.user_roles (user_id, role)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'editor'
);
```

#### **3\. `categories` (Parent & Child Hierarchy)**

```
-- Parent category
INSERT INTO public.categories (id, name_en, name_ar, slug, sort_order, is_protected)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  'Sweida File',
  'ملف السويداء',
  'sweida-file',
  2,
  false
);

-- Child category (Protected against deletion)
INSERT INTO public.categories (id, name_en, name_ar, slug, parent_id, sort_order, is_protected, description_en, description_ar)
VALUES (
  'c3d4e5f6-1111-2222-3333-444455556666',
  'Tammuz/July',
  'تموز',
  'tammuz-july',
  '22222222-2222-2222-2222-222222222222',
  1,
  true,
  'Archive of Massacres and Violations in Sweida',
  'أرشيف المجازر والانتهاكات في السويداء'
);
```

#### **4\. `tags`**

```
INSERT INTO public.tags (id, name_en, name_ar, slug)
VALUES (
  't1a2b3c4-9999-8888-7777-666655554444',
  'Local Economy',
  'الاقتصاد المحلي',
  'local-economy'
);
```

#### **5\. `posts`**

```
INSERT INTO public.posts (
  id,
  type,
  slug,
  status,
  author_id,
  category_id,
  title_en,
  title_ar,
  excerpt_en,
  excerpt_ar,
  content_en,
  content_ar,
  featured_image_path,
  location,
  source_credit,
  is_pinned,
  pinned_order,
  published_at
) VALUES (
  'p9o8i7u6-5555-4444-3333-222211110000',
  'article',
  'apple-harvest-season-begins-in-sweida',
  'published',
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'c3d4e5f6-1111-2222-3333-444455556666',
  'Apple Harvest Season Begins Across Sweida Orchards',
  'انطلاق موسم قطاف التفاح في بساتين السويداء',
  'Farmers report promising yields despite irrigation challenges this season.',
  'المزارعون يتوقعون إنتاجاً واعداً رغم تحديات الري هذا الموسم.',
  '<p>The annual harvest began early this morning across the mountain orchards...</p>',
  '<p>بدأ موسم الحصاد السنوي في ساعات الصباح الأولى عبر بساتين الجبل...</p>',
  'public_media/posts/harvest-2026.jpg',
  'Sweida Countryside',
  'Swaida News Agency Field Desk',
  true,
  1,
  now()
);
```

#### **6\. `post_tags` (Linking the Post and Tag)**

```
INSERT INTO public.post_tags (post_id, tag_id)
VALUES (
  'p9o8i7u6-5555-4444-3333-222211110000',
  't1a2b3c4-9999-8888-7777-666655554444'
);
```

#### **7\. `gallery_items`**

```
INSERT INTO public.gallery_items (post_id, image_path, caption_en, caption_ar, credit, sort_order)
VALUES (
  'p9o8i7u6-5555-4444-3333-222211110000',
  'public_media/posts/harvest-crates.jpg',
  'Crates of fresh apples ready for regional distribution.',
  'صناديق التفاح الطازج جاهزة للتوزيع.',
  'SNA / Photo Desk',
  1
);
```

#### **8\. `post_views`**

```
INSERT INTO public.post_views (post_id, visitor_id)
VALUES (
  'p9o8i7u6-5555-4444-3333-222211110000',
  'fp_browser_9f82c7a10b3'
);
```

#### **9\. `pages`**

```
INSERT INTO public.pages (slug, title_en, title_ar, content_en, content_ar)
VALUES (
  'about',
  'About Swaida News Agency',
  'عن وكالة أنباء السويداء',
  '<p>Independent reporting committed to truth and community documentation.</p>',
  '<p>تغطية إخبارية مستقلة ملتزمة بالحقيقة وتوثيق قضايا المجتمع.</p>'
);
```

#### **10\. `site_settings`**

```
INSERT INTO public.site_settings (key, value)
VALUES
  ('contact_email', 'contact@swaidanews.com'),
  ('contact_phone', '+1 234 567 890'),
  ('contact_address', 'Suwayda'),
  ('contact_webhook_url', 'https://hooks.slack.com/services/EXAMPLE');
```

### **1\. Row-Level Security (RLS) & Storage Policies Script**

This script secures all tables according to the newsroom hierarchy (Public, Journalist, Editor, Admin) and sets up the file storage buckets.

```
-- =============================================================================
-- 1. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- =============================================================================

ALTER TABLE public.user_roles   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_tags    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_views   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 2. USER ROLES POLICIES
-- =============================================================================

CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- =============================================================================
-- 3. PROFILES POLICIES
-- =============================================================================

CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- =============================================================================
-- 4. CATEGORIES & TAGS POLICIES
-- =============================================================================

CREATE POLICY "Categories are viewable by everyone"
  ON public.categories FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Editors and Admins can manage categories"
  ON public.categories FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'editor')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'editor')
  );

CREATE POLICY "Tags are viewable by everyone"
  ON public.tags FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Editors and Admins can manage tags"
  ON public.tags FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'editor')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'editor')
  );

-- =============================================================================
-- 5. POSTS POLICIES
-- =============================================================================

-- Public reads published posts; authenticated staff see drafts/in-review
CREATE POLICY "Published posts viewable by public; all viewable by staff"
  ON public.posts FOR SELECT
  TO public
  USING (status = 'published' OR auth.uid() IS NOT NULL);

-- Journalists can create their own posts
CREATE POLICY "Journalists can create posts"
  ON public.posts FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

-- Journalists update their own drafts; Editors & Admins update any post
CREATE POLICY "Journalists update own drafts; Editors and Admins update all"
  ON public.posts FOR UPDATE
  TO authenticated
  USING (
    (author_id = auth.uid() AND status = 'draft') OR
    public.has_role(auth.uid(), 'editor') OR
    public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    (author_id = auth.uid() AND status = 'draft') OR
    public.has_role(auth.uid(), 'editor') OR
    public.has_role(auth.uid(), 'admin')
  );

-- Only Editors and Admins can delete posts
CREATE POLICY "Editors and Admins can delete posts"
  ON public.posts FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'editor')
  );

-- =============================================================================
-- 6. POST TAGS & GALLERIES
-- =============================================================================

CREATE POLICY "Post tags are viewable by everyone"
  ON public.post_tags FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authors, editors and admins can manage post tags"
  ON public.post_tags FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_tags.post_id
      AND (
        p.author_id = auth.uid() OR
        public.has_role(auth.uid(), 'editor') OR
        public.has_role(auth.uid(), 'admin')
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_id
      AND (
        p.author_id = auth.uid() OR
        public.has_role(auth.uid(), 'editor') OR
        public.has_role(auth.uid(), 'admin')
      )
    )
  );

CREATE POLICY "Gallery items are viewable by everyone"
  ON public.gallery_items FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Staff can manage gallery items"
  ON public.gallery_items FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- =============================================================================
-- 7. POST VIEWS (ANALYTICS TELEMETRY)
-- =============================================================================

-- Anyone (including anon visitors) can register unique views
CREATE POLICY "Anyone can insert views"
  ON public.post_views FOR INSERT
  TO public
  WITH CHECK (true);

-- Only authenticated newsroom staff can read analytics records
CREATE POLICY "Authenticated users can read views"
  ON public.post_views FOR SELECT
  TO authenticated
  USING (true);

-- =============================================================================
-- 8. STATIC PAGES & SITE SETTINGS
-- =============================================================================

CREATE POLICY "Pages are viewable by everyone"
  ON public.pages FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Admins can manage pages"
  ON public.pages FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Settings are viewable by everyone"
  ON public.site_settings FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Admins can manage settings"
  ON public.site_settings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- =============================================================================
-- 9. STORAGE BUCKETS & STORAGE RLS POLICIES
-- =============================================================================

-- Create public storage buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES 
  ('public_media', 'public_media', true),
  ('videos', 'videos', true)
ON CONFLICT (id) DO NOTHING;

-- Public read access for media and videos
CREATE POLICY "Public read media" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'public_media');

CREATE POLICY "Public read videos" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'videos');

-- Authenticated staff upload permissions
CREATE POLICY "Authenticated staff can upload media" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'public_media');

CREATE POLICY "Authenticated staff can upload videos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'videos');

-- Owners update their files; Admins/Editors can update any
CREATE POLICY "Owners, Editors and Admins can update uploads" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    (bucket_id IN ('public_media', 'videos')) AND
    ((auth.uid())::text = owner_id::text OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'admin'))
  );

-- Only Editors and Admins can delete media files
CREATE POLICY "Editors and Admins can delete media" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    (bucket_id IN ('public_media', 'videos')) AND
    (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'editor'))
  );
```

---

### **2\. Full Category Hierarchy, Pages & Settings Seed Script**

This populates the complete bilingual 2-tier category tree, sets up the protected **Tammuz/July** archive, and creates the baseline static pages and configuration keys.

```
-- =============================================================================
-- 1. PARENT CATEGORIES
-- =============================================================================

INSERT INTO public.categories (id, name_en, name_ar, slug, sort_order, is_protected) VALUES
  ('11111111-1111-1111-1111-111111111111', 'News Content',     'المحتوى الإخباري', 'news-content',     1, false),
  ('22222222-2222-2222-2222-222222222222', 'Sweida File',      'ملف السويداء',     'sweida-file',      2, false),
  ('33333333-3333-3333-3333-333333333333', 'Community',        'المجتمع',          'community',        3, false),
  ('44444444-4444-4444-4444-444444444444', 'Economy',          'الاقتصاد',         'economy',          4, false),
  ('55555555-5555-5555-5555-555555555555', 'Culture & Thought','الثقافة والفكر',  'culture-thought',  5, false),
  ('66666666-6666-6666-6666-666666666666', 'Sports',           'الرياضة',          'sports',           6, false),
  ('77777777-7777-7777-7777-777777777777', 'Technology',       'التكنولوجيا',      'technology',       7, false),
  ('88888888-8888-8888-8888-888888888888', 'Public Figures',   'شخصيات عامة',      'public-figures',   8, false)
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar,
  sort_order = EXCLUDED.sort_order;

-- =============================================================================
-- 2. SUBCATEGORIES
-- =============================================================================

-- Under: News Content ('11111111-1111-1111-1111-111111111111')
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order) VALUES
  ('General News',             'أخبار عامة',       'general-news',       '11111111-1111-1111-1111-111111111111', 1),
  ('Local News',               'أخبار محلية',      'local-news',         '11111111-1111-1111-1111-111111111111', 2),
  ('Investigative Journalism', 'تحقيقات صحفية',   'investigations',     '11111111-1111-1111-1111-111111111111', 3),
  ('Incidents',                'حوادث',            'incidents',          '11111111-1111-1111-1111-111111111111', 4),
  ('Photo Reports',            'تقارير مصورة',     'photo-reports',      '11111111-1111-1111-1111-111111111111', 5),
  ('Citizen Journalism',       'صحافة المواطن',    'citizen-journalism', '11111111-1111-1111-1111-111111111111', 6)
ON CONFLICT (slug) DO NOTHING;

-- Under: Sweida File ('22222222-2222-2222-2222-222222222222') -> Tammuz / July (PROTECTED ARCHIVE)
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, is_protected, description_en, description_ar) VALUES
  (
    'Tammuz/July',
    'تموز',
    'tammuz-july',
    '22222222-2222-2222-2222-222222222222',
    1,
    true,
    'Archive of Massacres and Violations in Sweida - Dedicated to documenting events and violations from a historical and human rights perspective',
    'أرشيف المجازر والانتهاكات في السويداء - مخصص لتوثيق الأحداث والانتهاكات من منظور تاريخي وحقوقي'
  )
ON CONFLICT (slug) DO UPDATE SET
  is_protected = true,
  description_en = EXCLUDED.description_en,
  description_ar = EXCLUDED.description_ar;

-- Under: Community ('33333333-3333-3333-3333-333333333333')
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, description_en, description_ar) VALUES
  ('Expatriates',        'المغتربون',     'expatriates',    '33333333-3333-3333-3333-333333333333', 1, 'Highlighting expatriate news and their competencies', 'تسليط الضوء على أخبار المغتربين وكفاءاتهم'),
  ('Villages and Towns', 'القرى والبلدات', 'villages-towns', '33333333-3333-3333-3333-333333333333', 2, NULL, NULL),
  ('Complaints',         'شكاوى',         'complaints',     '33333333-3333-3333-3333-333333333333', 3, NULL, NULL),
  ('Youth',              'الشباب',        'youth',          '33333333-3333-3333-3333-333333333333', 4, NULL, NULL),
  ('Miscellaneous',      'منوعات',        'miscellaneous',  '33333333-3333-3333-3333-333333333333', 5, NULL, NULL)
ON CONFLICT (slug) DO NOTHING;

-- Under: Culture & Thought ('55555555-5555-5555-5555-555555555555')
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order) VALUES
  ('Culture and Arts',    'الثقافة والفنون', 'culture-arts',     '55555555-5555-5555-5555-555555555555', 1),
  ('Heritage',            'التراث',          'heritage',         '55555555-5555-5555-5555-555555555555', 2),
  ('Opinion Articles',    'مقالات رأي',      'opinion-articles', '55555555-5555-5555-5555-555555555555', 3),
  ('Studies and Research', 'دراسات وأبحاث',   'studies-research', '55555555-5555-5555-5555-555555555555', 4),
  ('Podcast',             'بودكاست',         'podcast',          '55555555-5555-5555-5555-555555555555', 5)
ON CONFLICT (slug) DO NOTHING;

-- Under: Public Figures ('88888888-8888-8888-8888-888888888888')
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, description_en, description_ar) VALUES
  ('Supporters Voices', 'أصوات الداعمين', 'supporters-voices', '88888888-8888-8888-8888-888888888888', 1, 'Opinions from specialists and influencers', 'آراء المختصين والمؤثرين الداعمين للقضية'),
  ('Celebrities',       'المشاهير',       'celebrities',       '88888888-8888-8888-8888-888888888888', 2, NULL, NULL)
ON CONFLICT (slug) DO NOTHING;

-- =============================================================================
-- 3. DEFAULT STATIC EDITORIAL PAGES
-- =============================================================================

INSERT INTO public.pages (slug, title_en, title_ar, content_en, content_ar) VALUES
  (
    'about',
    'About Swaida News Agency',
    'عن وكالة أنباء السويداء',
    '<h2>Our Mission</h2><p>We are committed to delivering accurate, unbiased, and timely news to our readers. Our team of dedicated journalists works around the clock to bring you the stories that matter.</p><h2>Our Values</h2><p>Integrity, accuracy, and commitment to truth are at the core of everything we do.</p>',
    '<h2>مهمتنا</h2><p>نحن ملتزمون بتقديم أخبار دقيقة وغير متحيزة وفي الوقت المناسب لقرائنا. يعمل فريقنا من الصحفيين المتفانين على مدار الساعة لتقديم القصص التي تهمك.</p><h2>قيمنا</h2><p>النزاهة والدقة والالتزام بالحقيقة هي جوهر كل ما نقوم به.</p>'
  ),
  (
    'privacy',
    'Privacy Policy',
    'سياسة الخصوصية',
    '<p>We respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you visit our website.</p><h2>Information Collection</h2><p>We collect information that you voluntarily provide through contact forms or site registration.</p>',
    '<p>نحن نحترم خصوصيتك ونلتزم بحماية بياناتك الشخصية. توضح سياسة الخصوصية هذه كيفية جمع معلوماتك واستخدامها وحمايتها عند زيارتك لموقعنا.</p><h2>جمع المعلومات</h2><p>نقوم بجمع المعلومات التي تقدمها طوعاً من خلال نماذج الاتصال أو التسجيل في الموقع.</p>'
  ),
  (
    'terms',
    'Terms of Service',
    'الشروط والأحكام',
    '<p>By using this website, you agree to comply with the following terms and conditions. Please read them carefully before using our services.</p><h2>Content Usage</h2><p>All content published on this website is protected by intellectual property rights. No content may be copied or republished without prior permission.</p>',
    '<p>باستخدامك لهذا الموقع، فإنك توافق على الالتزام بالشروط والأحكام التالية. يرجى قراءتها بعناية قبل استخدام خدماتنا.</p><h2>استخدام المحتوى</h2><p>جميع المحتويات المنشورة على هذا الموقع محمية بحقوق الملكية الفكرية. لا يجوز نسخ أو إعادة نشر أي محتوى دون إذن مسبق.</p>'
  )
ON CONFLICT (slug) DO UPDATE SET
  title_en = EXCLUDED.title_en,
  title_ar = EXCLUDED.title_ar,
  content_en = EXCLUDED.content_en,
  content_ar = EXCLUDED.content_ar;

-- =============================================================================
-- 4. SITE SETTINGS DEFAULTS
-- =============================================================================

INSERT INTO public.site_settings (key, value) VALUES
  ('contact_email', 'contact@swaidanews.com'),
  ('contact_phone', '+1 234 567 890'),
  ('contact_address', 'Suwayda'),
  ('contact_webhook_url', '')
ON CONFLICT (key) DO NOTHING;
```

