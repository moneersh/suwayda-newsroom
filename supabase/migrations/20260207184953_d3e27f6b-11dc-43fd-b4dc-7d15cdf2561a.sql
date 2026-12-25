-- Add parent_id for hierarchical categories
ALTER TABLE public.categories ADD COLUMN parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.categories ADD COLUMN sort_order INTEGER DEFAULT 0;

-- Clear existing categories and add new structure
DELETE FROM public.categories;

-- Parent Categories
INSERT INTO public.categories (id, name_en, name_ar, slug, sort_order) VALUES
  ('11111111-1111-1111-1111-111111111111', 'News Content', 'المحتوى الإخباري', 'news-content', 1),
  ('22222222-2222-2222-2222-222222222222', 'Sweida File', 'ملف السويداء', 'sweida-file', 2),
  ('33333333-3333-3333-3333-333333333333', 'Community', 'المجتمع', 'community', 3),
  ('44444444-4444-4444-4444-444444444444', 'Economy', 'الاقتصاد', 'economy', 4),
  ('55555555-5555-5555-5555-555555555555', 'Culture & Thought', 'الثقافة والفكر', 'culture-thought', 5),
  ('66666666-6666-6666-6666-666666666666', 'Sports', 'الرياضة', 'sports', 6),
  ('77777777-7777-7777-7777-777777777777', 'Technology', 'التكنولوجيا', 'technology', 7),
  ('88888888-8888-8888-8888-888888888888', 'Public Figures', 'شخصيات عامة', 'public-figures', 8);

-- News Content subcategories
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order) VALUES
  ('General News', 'أخبار عامة', 'general-news', '11111111-1111-1111-1111-111111111111', 1),
  ('Local News', 'أخبار محلية', 'local-news', '11111111-1111-1111-1111-111111111111', 2),
  ('Investigative Journalism', 'تحقيقات صحفية', 'investigations', '11111111-1111-1111-1111-111111111111', 3),
  ('Incidents', 'حوادث', 'incidents', '11111111-1111-1111-1111-111111111111', 4),
  ('Photo Reports', 'تقارير مصورة', 'photo-reports', '11111111-1111-1111-1111-111111111111', 5),
  ('Citizen Journalism', 'صحافة المواطن', 'citizen-journalism', '11111111-1111-1111-1111-111111111111', 6);

-- Sweida File subcategories
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, description_en, description_ar) VALUES
  ('Tammuz/July', 'تموز', 'tammuz-july', '22222222-2222-2222-2222-222222222222', 1, 'Archive of Massacres and Violations in Sweida - Dedicated to documenting events and violations from a historical and human rights perspective', 'أرشيف المجازر والانتهاكات في السويداء - مخصص لتوثيق الأحداث والانتهاكات من منظور تاريخي وحقوقي');

-- Community subcategories
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, description_en, description_ar) VALUES
  ('Expatriates', 'المغتربون', 'expatriates', '33333333-3333-3333-3333-333333333333', 1, 'Highlighting expatriate news and their competencies', 'تسليط الضوء على أخبار المغتربين وكفاءاتهم'),
  ('Villages and Towns', 'القرى والبلدات', 'villages-towns', '33333333-3333-3333-3333-333333333333', 2, NULL, NULL),
  ('Complaints', 'شكاوى', 'complaints', '33333333-3333-3333-3333-333333333333', 3, NULL, NULL),
  ('Youth', 'الشباب', 'youth', '33333333-3333-3333-3333-333333333333', 4, NULL, NULL),
  ('Miscellaneous', 'منوعات', 'miscellaneous', '33333333-3333-3333-3333-333333333333', 5, NULL, NULL);

-- Culture & Thought subcategories
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order) VALUES
  ('Culture and Arts', 'الثقافة والفنون', 'culture-arts', '55555555-5555-5555-5555-555555555555', 1),
  ('Heritage', 'التراث', 'heritage', '55555555-5555-5555-5555-555555555555', 2),
  ('Opinion Articles', 'مقالات رأي', 'opinion-articles', '55555555-5555-5555-5555-555555555555', 3),
  ('Studies and Research', 'دراسات وأبحاث', 'studies-research', '55555555-5555-5555-5555-555555555555', 4),
  ('Podcast', 'بودكاست', 'podcast', '55555555-5555-5555-5555-555555555555', 5);

-- Facebook Posts (supporters section)
INSERT INTO public.categories (name_en, name_ar, slug, parent_id, sort_order, description_en, description_ar) VALUES
  ('Supporters Voices', 'أصوات الداعمين', 'supporters-voices', '88888888-8888-8888-8888-888888888888', 1, 'Opinions from specialists and influencers supporting the Druze cause', 'آراء المختصين والمؤثرين الداعمين للقضية الدرزية'),
  ('Celebrities', 'المشاهير', 'celebrities', '88888888-8888-8888-8888-888888888888', 2, NULL, NULL);