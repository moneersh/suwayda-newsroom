-- Add is_protected flag to categories
ALTER TABLE public.categories
ADD COLUMN IF NOT EXISTS is_protected boolean NOT NULL DEFAULT false;

-- Mark Tammuz/July as protected (matched by slug variants)
UPDATE public.categories
SET is_protected = true
WHERE slug IN ('tammuz-july', 'tammuz', 'july', 'tammuz_july')
   OR lower(name_en) LIKE '%tammuz%'
   OR name_ar LIKE '%تموز%';

-- Trigger: prevent deletion of protected categories
CREATE OR REPLACE FUNCTION public.prevent_protected_category_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.is_protected = true THEN
    RAISE EXCEPTION 'Cannot delete protected category: %', OLD.name_en
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_protected_category_delete ON public.categories;
CREATE TRIGGER trg_prevent_protected_category_delete
BEFORE DELETE ON public.categories
FOR EACH ROW
EXECUTE FUNCTION public.prevent_protected_category_delete();