-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('admin', 'editor', 'journalist');

-- Create enum for post status
CREATE TYPE public.post_status AS ENUM ('draft', 'in_review', 'published');

-- Create enum for post type
CREATE TYPE public.post_type AS ENUM ('article', 'video', 'gallery');

-- Create user_roles table (security best practice - separate from profiles)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'journalist',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Create profiles table
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create categories table
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description_en TEXT,
    description_ar TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create tags table
CREATE TABLE public.tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create posts table (unified for articles, videos, galleries)
CREATE TABLE public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type post_type NOT NULL DEFAULT 'article',
    slug TEXT UNIQUE NOT NULL,
    status post_status NOT NULL DEFAULT 'draft',
    author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    title_en TEXT NOT NULL,
    title_ar TEXT,
    excerpt_en TEXT,
    excerpt_ar TEXT,
    content_en TEXT,
    content_ar TEXT,
    video_url TEXT,
    video_storage_path TEXT,
    featured_image_path TEXT,
    gallery_cover_image_path TEXT,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    location TEXT,
    source_credit TEXT,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    published_at TIMESTAMP WITH TIME ZONE
);

-- Create post_tags junction table
CREATE TABLE public.post_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
    tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (post_id, tag_id)
);

-- Create gallery_items table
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

-- Enable RLS on all tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to get user's highest role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1
$$;

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles" ON public.user_roles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles" ON public.user_roles
    FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles" ON public.user_roles
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for profiles
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles
    FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- RLS Policies for categories
CREATE POLICY "Categories are viewable by everyone" ON public.categories
    FOR SELECT USING (true);

CREATE POLICY "Editors and Admins can manage categories" ON public.categories
    FOR ALL USING (
        public.has_role(auth.uid(), 'admin') OR 
        public.has_role(auth.uid(), 'editor')
    );

-- RLS Policies for tags
CREATE POLICY "Tags are viewable by everyone" ON public.tags
    FOR SELECT USING (true);

CREATE POLICY "Editors and Admins can manage tags" ON public.tags
    FOR ALL USING (
        public.has_role(auth.uid(), 'admin') OR 
        public.has_role(auth.uid(), 'editor')
    );

-- RLS Policies for posts
CREATE POLICY "Published posts are viewable by everyone" ON public.posts
    FOR SELECT USING (status = 'published' OR auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can view all posts" ON public.posts
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Journalists can create posts" ON public.posts
    FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());

CREATE POLICY "Journalists can update their own drafts" ON public.posts
    FOR UPDATE TO authenticated USING (
        (author_id = auth.uid() AND status = 'draft') OR
        public.has_role(auth.uid(), 'editor') OR
        public.has_role(auth.uid(), 'admin')
    );

CREATE POLICY "Editors and Admins can delete posts" ON public.posts
    FOR DELETE USING (
        public.has_role(auth.uid(), 'admin') OR 
        public.has_role(auth.uid(), 'editor')
    );

-- RLS Policies for post_tags
CREATE POLICY "Post tags are viewable by everyone" ON public.post_tags
    FOR SELECT USING (true);

CREATE POLICY "Authenticated users can manage post tags" ON public.post_tags
    FOR ALL TO authenticated USING (true);

-- RLS Policies for gallery_items
CREATE POLICY "Gallery items are viewable by everyone" ON public.gallery_items
    FOR SELECT USING (true);

CREATE POLICY "Authenticated users can manage gallery items" ON public.gallery_items
    FOR ALL TO authenticated USING (true);

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (new.id, COALESCE(new.raw_user_meta_data ->> 'display_name', new.email));
  
  -- Assign default journalist role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'journalist');
  
  RETURN new;
END;
$$;

-- Create trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('public_media', 'public_media', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('videos', 'videos', true);

-- Storage policies for public_media
CREATE POLICY "Public media is accessible to everyone" ON storage.objects
    FOR SELECT USING (bucket_id = 'public_media');

CREATE POLICY "Authenticated users can upload media" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'public_media');

CREATE POLICY "Authenticated users can update their uploads" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'public_media');

CREATE POLICY "Editors and Admins can delete media" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'public_media' AND (
            public.has_role(auth.uid(), 'admin') OR 
            public.has_role(auth.uid(), 'editor')
        )
    );

-- Storage policies for videos
CREATE POLICY "Videos are accessible to everyone" ON storage.objects
    FOR SELECT USING (bucket_id = 'videos');

CREATE POLICY "Authenticated users can upload videos" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'videos');

CREATE POLICY "Authenticated users can update their videos" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'videos');

CREATE POLICY "Editors and Admins can delete videos" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'videos' AND (
            public.has_role(auth.uid(), 'admin') OR 
            public.has_role(auth.uid(), 'editor')
        )
    );