CREATE OR REPLACE FUNCTION public.get_post_unique_views(_post_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(DISTINCT visitor_id)::int
  FROM public.post_views
  WHERE post_id = _post_id
$$;

GRANT EXECUTE ON FUNCTION public.get_post_unique_views(uuid) TO anon, authenticated;