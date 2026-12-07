BEGIN;

CREATE OR REPLACE FUNCTION public.get_pending_robux_order_count()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT count(*)::bigint
  FROM public.robux_orders
  WHERE status = 'pending'
    AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role);
$function$;

REVOKE ALL ON FUNCTION public.get_pending_robux_order_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_robux_order_count() TO authenticated;

COMMIT;
