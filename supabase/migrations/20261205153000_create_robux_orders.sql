CREATE TABLE IF NOT EXISTS public.robux_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roblox_username text NOT NULL CHECK (roblox_username ~ '^[A-Za-z0-9_]{3,20}$'),
  robux_amount integer NOT NULL CHECK (robux_amount BETWEEN 1 AND 1000000000),
  rate_per_robux integer NOT NULL DEFAULT 145 CHECK (rate_per_robux = 145),
  total_price bigint GENERATED ALWAYS AS (robux_amount::bigint * rate_per_robux::bigint) STORED,
  buyer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.robux_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.robux_orders FROM anon, authenticated;
GRANT INSERT (roblox_username, robux_amount, buyer_user_id) ON public.robux_orders TO anon, authenticated;
GRANT SELECT ON public.robux_orders TO authenticated;
GRANT UPDATE (status, reviewed_at, reviewed_by) ON public.robux_orders TO authenticated;

DROP POLICY IF EXISTS "Anyone can submit a Robux order" ON public.robux_orders;
CREATE POLICY "Anyone can submit a Robux order"
  ON public.robux_orders FOR INSERT TO anon, authenticated
  WITH CHECK (buyer_user_id IS NULL OR buyer_user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Admins can view Robux orders" ON public.robux_orders;
CREATE POLICY "Admins can view Robux orders"
  ON public.robux_orders FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can review pending Robux orders" ON public.robux_orders;
CREATE POLICY "Admins can review pending Robux orders"
  ON public.robux_orders FOR UPDATE TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND status = 'pending'
  )
  WITH CHECK (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND status IN ('approved', 'rejected')
    AND reviewed_by = (SELECT auth.uid())
    AND reviewed_at IS NOT NULL
  );
