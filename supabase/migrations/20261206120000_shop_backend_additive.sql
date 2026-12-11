BEGIN;

-- Add missing application fields while preserving the existing profiles table.
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user', 'ctv');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.product_type AS ENUM ('account', 'boost');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS user_id uuid GENERATED ALWAYS AS (id) STORED,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS balance integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transfer_code text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS phone text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_user_id_shop_unique ON public.profiles (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_shop_unique ON public.profiles (lower(username)) WHERE username IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_transfer_code_shop_unique ON public.profiles (transfer_code) WHERE transfer_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _user_id AND ur.role = _role
    );
$$;

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  image_url text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  price integer NOT NULL CHECK (price >= 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category text NOT NULL,
  image_url text,
  status text NOT NULL DEFAULT 'active',
  product_type public.product_type NOT NULL DEFAULT 'account',
  account_info text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_name text NOT NULL,
  product_category text NOT NULL,
  price integer NOT NULL CHECK (price >= 0),
  account_info text,
  order_code text UNIQUE,
  status text NOT NULL DEFAULT 'success',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id),
  account_info text NOT NULL,
  is_sold boolean NOT NULL DEFAULT false,
  sold_to_order_id uuid REFERENCES public.orders(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.topup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  method text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  request_id text,
  card_result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.boost_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name text NOT NULL,
  price integer NOT NULL CHECK (price >= 0),
  account_username text NOT NULL,
  account_password text NOT NULL,
  customer_note text,
  admin_note text,
  status text NOT NULL DEFAULT 'pending',
  refunded boolean NOT NULL DEFAULT false,
  order_code text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.discount_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_percent integer NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  discount_amount integer NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses >= 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  min_order_amount integer NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ctv_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  user_id uuid,
  assigned_categories text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_active_ctv(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.ctv_assignments ca
    WHERE ca.user_id = _user_id AND ca.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_ctv_for_category(_user_id uuid, _category text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.ctv_assignments ca
    WHERE ca.user_id = _user_id
      AND ca.is_active = true
      AND _category = ANY(ca.assigned_categories)
  );
$$;

CREATE TABLE IF NOT EXISTS public.shop_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.robux_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roblox_username text NOT NULL CHECK (roblox_username ~ '^[A-Za-z0-9_]{3,20}$'),
  robux_amount integer NOT NULL CHECK (robux_amount BETWEEN 1 AND 1000000000),
  rate_per_robux integer NOT NULL DEFAULT 145 CHECK (rate_per_robux = 145),
  total_price bigint GENERATED ALWAYS AS (robux_amount::bigint * rate_per_robux::bigint) STORED,
  buyer_user_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);

CREATE TABLE IF NOT EXISTS public.profile_balance_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('purchase', 'boost_purchase', 'topup', 'admin_adjustment', 'boost_refund')),
  amount integer NOT NULL CHECK (amount <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  reference_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_status_category_idx ON public.products (status, category);
CREATE INDEX IF NOT EXISTS product_accounts_available_idx ON public.product_accounts (product_id, created_at) WHERE is_sold = false;
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS topup_requests_user_created_idx ON public.topup_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS boost_orders_user_created_idx ON public.boost_orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS robux_orders_status_created_idx ON public.robux_orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS balance_ledger_user_created_idx ON public.profile_balance_ledger (user_id, created_at DESC);

-- Keep app-owned tables behind RLS; no delete policies are added.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ctv_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.robux_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_balance_ledger ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.products TO authenticated;
GRANT SELECT ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.product_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.topup_requests TO authenticated;
GRANT SELECT ON public.boost_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.discount_codes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ctv_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.shop_settings TO authenticated;
GRANT SELECT, UPDATE ON public.robux_orders TO authenticated;
GRANT SELECT ON public.profile_balance_ledger TO authenticated;
GRANT SELECT ON public.categories, public.products, public.discount_codes, public.shop_settings TO anon;

-- Balance and transfer codes must be changed only by the secure RPCs below.
REVOKE UPDATE (balance, transfer_code) ON public.profiles FROM anon, authenticated;
REVOKE ALL ON public.robux_orders FROM anon, authenticated;
GRANT INSERT (roblox_username, robux_amount, buyer_user_id) ON public.robux_orders TO anon, authenticated;
GRANT SELECT ON public.robux_orders TO authenticated;
GRANT UPDATE (status, reviewed_at, reviewed_by) ON public.robux_orders TO authenticated;

CREATE POLICY shop_profiles_admin_select ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_profiles_admin_update ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_roles_self_or_admin_select ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_roles_admin_insert ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_categories_public_read ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY shop_categories_admin_insert ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_categories_admin_update ON public.categories FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_products_public_read ON public.products FOR SELECT TO anon, authenticated
  USING (status = 'active' OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    OR public.is_ctv_for_category((SELECT auth.uid()), category));
CREATE POLICY shop_products_admin_insert ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_products_admin_update ON public.products FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_products_ctv_insert ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.is_ctv_for_category((SELECT auth.uid()), category));
CREATE POLICY shop_products_ctv_update ON public.products FOR UPDATE TO authenticated
  USING (public.is_ctv_for_category((SELECT auth.uid()), category))
  WITH CHECK (public.is_ctv_for_category((SELECT auth.uid()), category));

CREATE POLICY shop_product_accounts_admin_read ON public.product_accounts FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_product_accounts_admin_insert ON public.product_accounts FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_product_accounts_admin_update ON public.product_accounts FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_product_accounts_ctv_read ON public.product_accounts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id
    AND public.is_ctv_for_category((SELECT auth.uid()), p.category)));
CREATE POLICY shop_product_accounts_ctv_insert ON public.product_accounts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id
    AND public.is_ctv_for_category((SELECT auth.uid()), p.category)));
CREATE POLICY shop_product_accounts_ctv_update ON public.product_accounts FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id
    AND public.is_ctv_for_category((SELECT auth.uid()), p.category)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id
    AND public.is_ctv_for_category((SELECT auth.uid()), p.category)));

CREATE POLICY shop_orders_owner_read ON public.orders FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY shop_orders_admin_read ON public.orders FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_orders_admin_update ON public.orders FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_topups_owner_read ON public.topup_requests FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY shop_topups_owner_insert ON public.topup_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'pending' AND reviewed_by IS NULL);
CREATE POLICY shop_topups_admin_read ON public.topup_requests FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_topups_admin_update ON public.topup_requests FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_boost_orders_owner_read ON public.boost_orders FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY shop_boost_orders_admin_read ON public.boost_orders FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_boost_orders_admin_update ON public.boost_orders FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_discount_public_read ON public.discount_codes FOR SELECT TO anon, authenticated
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));
CREATE POLICY shop_discount_admin_insert ON public.discount_codes FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_discount_admin_update ON public.discount_codes FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_ctv_admin_read ON public.ctv_assignments FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_ctv_admin_insert ON public.ctv_assignments FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_ctv_admin_update ON public.ctv_assignments FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_ctv_owner_read ON public.ctv_assignments FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY shop_settings_public_read ON public.shop_settings FOR SELECT TO anon, authenticated
  USING (key !~* '(key|secret|token|password)');
CREATE POLICY shop_settings_admin_read ON public.shop_settings FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_settings_admin_insert ON public.shop_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_settings_admin_update ON public.shop_settings FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY shop_robux_public_submit ON public.robux_orders FOR INSERT TO anon, authenticated
  WITH CHECK (buyer_user_id IS NULL OR buyer_user_id = (SELECT auth.uid()));
CREATE POLICY shop_robux_admin_read ON public.robux_orders FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_robux_admin_review ON public.robux_orders FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) AND status = 'pending')
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND status IN ('approved', 'rejected') AND reviewed_by = (SELECT auth.uid()) AND reviewed_at IS NOT NULL);

CREATE POLICY shop_balance_ledger_owner_read ON public.profile_balance_ledger FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY shop_balance_ledger_admin_read ON public.profile_balance_ledger FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_transfer_code text := pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_name text := COALESCE(NEW.raw_user_meta_data ->> 'display_name', NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'username', NEW.email);
BEGIN
  INSERT INTO public.profiles (id, full_name, display_name, username, email, transfer_code)
  VALUES (NEW.id, v_name, v_name, NEW.raw_user_meta_data ->> 'username', NEW.email, v_transfer_code)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.username_available(p_username text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE pg_catalog.lower(p.username) = pg_catalog.lower(p_username)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_email_by_username(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.email
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  WHERE pg_catalog.lower(p.username) = pg_catalog.lower(p_username)
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_topup_leaderboard(limit_count integer DEFAULT 10)
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, total_amount bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT t.user_id, p.display_name, p.avatar_url, pg_catalog.sum(t.amount)::bigint
  FROM public.topup_requests t
  JOIN public.profiles p ON p.user_id = t.user_id
  WHERE t.status = 'approved'
  GROUP BY t.user_id, p.display_name, p.avatar_url
  ORDER BY pg_catalog.sum(t.amount) DESC
  LIMIT pg_catalog.least(pg_catalog.greatest(COALESCE(limit_count, 10), 1), 50);
$$;

CREATE OR REPLACE FUNCTION public.get_recent_purchases(limit_count integer DEFAULT 10)
RETURNS TABLE(product_name text, product_category text, price integer, created_at timestamptz, display_name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.product_name, o.product_category, o.price, o.created_at, p.display_name, p.avatar_url
  FROM public.orders o
  LEFT JOIN public.profiles p ON p.user_id = o.user_id
  ORDER BY o.created_at DESC
  LIMIT pg_catalog.least(pg_catalog.greatest(COALESCE(limit_count, 10), 1), 50);
$$;

CREATE OR REPLACE FUNCTION public.purchase_product_batch(
  p_user_id uuid,
  p_product_id uuid,
  p_quantity integer,
  p_discount_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_discount public.discount_codes%ROWTYPE;
  v_account record;
  v_order_id uuid;
  v_order_code text := 'VAK';
  v_chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_account_ids uuid[] := ARRAY[]::uuid[];
  v_account_info text[] := ARRAY[]::text[];
  v_count integer := 0;
  v_total bigint;
  v_discount_amount bigint := 0;
  v_final bigint;
  v_balance integer;
  v_i integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR p_user_id <> (SELECT auth.uid()) THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không hợp lệ');
  END IF;
  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 100 THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Số lượng không hợp lệ');
  END IF;

  SELECT * INTO v_product FROM public.products
    WHERE id = p_product_id AND status = 'active' AND product_type = 'account'
    FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Sản phẩm không tồn tại');
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không tìm thấy hồ sơ');
  END IF;

  v_total := v_product.price::bigint * p_quantity;
  IF p_discount_code IS NOT NULL AND pg_catalog.btrim(p_discount_code) <> '' THEN
    SELECT * INTO v_discount FROM public.discount_codes
      WHERE code = pg_catalog.upper(pg_catalog.btrim(p_discount_code)) AND is_active = true
      FOR UPDATE;
    IF NOT FOUND THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Mã giảm giá không hợp lệ');
    END IF;
    IF v_discount.max_uses IS NOT NULL AND v_discount.used_count >= v_discount.max_uses THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Mã giảm giá đã hết lượt sử dụng');
    END IF;
    IF v_discount.expires_at IS NOT NULL AND v_discount.expires_at <= pg_catalog.now() THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Mã giảm giá đã hết hạn');
    END IF;
    IF v_total < v_discount.min_order_amount THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Đơn hàng chưa đạt giá trị tối thiểu');
    END IF;
    v_discount_amount := pg_catalog.floor(v_total * v_discount.discount_percent / 100.0)::bigint + v_discount.discount_amount;
  END IF;

  v_final := pg_catalog.greatest(0, v_total - v_discount_amount);
  IF v_final > 2147483647 OR v_profile.balance < v_final THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Số dư không đủ');
  END IF;

  FOR v_account IN
    SELECT pa.id, pa.account_info FROM public.product_accounts pa
    WHERE pa.product_id = p_product_id AND pa.is_sold = false
    ORDER BY pa.created_at, pa.id
    LIMIT p_quantity
    FOR UPDATE SKIP LOCKED
  LOOP
    v_account_ids := pg_catalog.array_append(v_account_ids, v_account.id);
    v_account_info := pg_catalog.array_append(v_account_info, v_account.account_info);
    v_count := v_count + 1;
  END LOOP;
  IF v_count < p_quantity THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không đủ hàng');
  END IF;

  FOR v_i IN 1..12 LOOP
    v_order_code := v_order_code || pg_catalog.substr(v_chars, (pg_catalog.floor(pg_catalog.random() * 36) + 1)::integer, 1);
  END LOOP;

  INSERT INTO public.orders (user_id, product_name, product_category, price, account_info, order_code)
  VALUES (p_user_id, v_product.name, v_product.category, v_final::integer, pg_catalog.array_to_string(v_account_info, E'\n'), v_order_code)
  RETURNING id INTO v_order_id;

  UPDATE public.product_accounts
  SET is_sold = true, sold_to_order_id = v_order_id
  WHERE id = ANY(v_account_ids);

  UPDATE public.products SET stock = pg_catalog.greatest(0, stock - p_quantity) WHERE id = p_product_id;
  UPDATE public.profiles SET balance = balance - v_final::integer WHERE user_id = p_user_id RETURNING balance INTO v_balance;
  IF v_final > 0 THEN
    INSERT INTO public.profile_balance_ledger (user_id, entry_type, amount, balance_after, reference_id, note)
    VALUES (p_user_id, 'purchase', -v_final::integer, v_balance, v_order_id, 'Purchase ' || v_order_code);
  END IF;
  IF v_discount.id IS NOT NULL THEN
    UPDATE public.discount_codes SET used_count = used_count + 1 WHERE id = v_discount.id;
  END IF;

  RETURN pg_catalog.jsonb_build_object('success', true, 'order_code', v_order_code, 'order_id', v_order_id,
    'account_infos', pg_catalog.to_jsonb(v_account_info), 'total_price', v_final, 'discount_amount', v_discount_amount, 'quantity', p_quantity);
END;
$$;

CREATE OR REPLACE FUNCTION public.purchase_product(p_user_id uuid, p_product_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.purchase_product_batch(p_user_id, p_product_id, 1, NULL);
$$;

CREATE OR REPLACE FUNCTION public.purchase_boost(
  p_user_id uuid, p_product_id uuid, p_username text, p_password text, p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_order_id uuid;
  v_order_code text := 'VAK';
  v_chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_i integer;
  v_balance integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR p_user_id <> (SELECT auth.uid()) THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không hợp lệ');
  END IF;
  IF pg_catalog.btrim(COALESCE(p_username, '')) = '' OR pg_catalog.btrim(COALESCE(p_password, '')) = '' THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Vui lòng nhập tài khoản và mật khẩu');
  END IF;
  SELECT * INTO v_product FROM public.products
    WHERE id = p_product_id AND status = 'active' AND product_type = 'boost' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Dịch vụ không tồn tại');
  END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_profile.balance < v_product.price THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Số dư không đủ');
  END IF;
  FOR v_i IN 1..12 LOOP
    v_order_code := v_order_code || pg_catalog.substr(v_chars, (pg_catalog.floor(pg_catalog.random() * 36) + 1)::integer, 1);
  END LOOP;
  INSERT INTO public.boost_orders (user_id, product_id, product_name, price, account_username, account_password, customer_note, order_code)
  VALUES (p_user_id, p_product_id, v_product.name, v_product.price, pg_catalog.btrim(p_username), p_password, p_note, v_order_code)
  RETURNING id INTO v_order_id;
  UPDATE public.profiles SET balance = balance - v_product.price WHERE user_id = p_user_id RETURNING balance INTO v_balance;
  IF v_product.price > 0 THEN
    INSERT INTO public.profile_balance_ledger (user_id, entry_type, amount, balance_after, reference_id, note)
    VALUES (p_user_id, 'boost_purchase', -v_product.price, v_balance, v_order_id, 'Boost purchase ' || v_order_code);
  END IF;
  RETURN pg_catalog.jsonb_build_object('success', true, 'order_code', v_order_code, 'order_id', v_order_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_boost_order(p_order_id uuid, p_refund boolean, p_admin_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.boost_orders%ROWTYPE;
  v_balance integer;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Forbidden');
  END IF;
  SELECT * INTO v_order FROM public.boost_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status IN ('completed', 'cancelled', 'cancelled_refunded') THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Đơn không tồn tại hoặc đã đóng');
  END IF;
  IF p_refund THEN
    UPDATE public.profiles SET balance = balance + v_order.price WHERE user_id = v_order.user_id RETURNING balance INTO v_balance;
    IF v_order.price > 0 THEN
      INSERT INTO public.profile_balance_ledger (user_id, entry_type, amount, balance_after, reference_id, note)
      VALUES (v_order.user_id, 'boost_refund', v_order.price, v_balance, v_order.id, 'Refund ' || COALESCE(p_admin_note, ''));
    END IF;
    UPDATE public.boost_orders SET status = 'cancelled_refunded', refunded = true, admin_note = p_admin_note WHERE id = p_order_id;
  ELSE
    UPDATE public.boost_orders SET status = 'cancelled', admin_note = p_admin_note WHERE id = p_order_id;
  END IF;
  RETURN pg_catalog.jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_review_topup(p_request_id uuid, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_topup public.topup_requests%ROWTYPE;
  v_credit integer;
  v_bonus numeric := 0;
  v_balance integer;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Forbidden');
  END IF;
  IF p_action NOT IN ('approved', 'rejected') THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Trạng thái không hợp lệ');
  END IF;
  SELECT * INTO v_topup FROM public.topup_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_topup.status <> 'pending' THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Yêu cầu không tồn tại hoặc đã được xử lý');
  END IF;
  IF p_action = 'approved' THEN
    IF pg_catalog.lower(v_topup.method) LIKE '%thẻ cào%' THEN
      v_credit := pg_catalog.floor(v_topup.amount * 0.8)::integer;
    ELSE
      v_bonus := CASE WHEN v_topup.amount >= 1000000 THEN 0.15 WHEN v_topup.amount >= 100000 THEN 0.10
        WHEN v_topup.amount >= 50000 THEN 0.06 WHEN v_topup.amount >= 10000 THEN 0.05 ELSE 0 END;
      v_credit := pg_catalog.floor(v_topup.amount * (1 + v_bonus))::integer;
    END IF;
    IF v_credit <= 0 THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Số tiền thực cộng không hợp lệ');
    END IF;
    UPDATE public.profiles SET balance = balance + v_credit WHERE user_id = v_topup.user_id RETURNING balance INTO v_balance;
    IF v_balance IS NULL THEN
      RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không tìm thấy hồ sơ người dùng');
    END IF;
    INSERT INTO public.profile_balance_ledger (user_id, entry_type, amount, balance_after, reference_id, note)
    VALUES (v_topup.user_id, 'topup', v_credit, v_balance, v_topup.id, 'Top-up ' || v_topup.method);
  END IF;
  UPDATE public.topup_requests SET status = p_action, reviewed_by = (SELECT auth.uid()), reviewed_at = pg_catalog.now()
  WHERE id = p_request_id;
  RETURN pg_catalog.jsonb_build_object('success', true, 'credited_amount', COALESCE(v_credit, 0));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_adjust_balance(p_user_id uuid, p_delta integer, p_note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_balance integer;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Forbidden');
  END IF;
  IF p_delta IS NULL OR p_delta = 0 THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Số tiền không hợp lệ');
  END IF;
  UPDATE public.profiles SET balance = balance + p_delta
  WHERE user_id = p_user_id AND balance + p_delta >= 0
  RETURNING balance INTO v_balance;
  IF v_balance IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'Không tìm thấy hồ sơ hoặc số dư không đủ');
  END IF;
  INSERT INTO public.profile_balance_ledger (user_id, entry_type, amount, balance_after, note)
  VALUES (p_user_id, 'admin_adjustment', p_delta, v_balance, p_note);
  RETURN pg_catalog.jsonb_build_object('success', true, 'balance', v_balance);
END;
$$;

-- Updated timestamps are maintained by database triggers.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_profiles_updated_at' AND tgrelid = 'public.profiles'::regclass) THEN
    CREATE TRIGGER shop_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_products_updated_at' AND tgrelid = 'public.products'::regclass) THEN
    CREATE TRIGGER shop_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_topups_updated_at' AND tgrelid = 'public.topup_requests'::regclass) THEN
    CREATE TRIGGER shop_topups_updated_at BEFORE UPDATE ON public.topup_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_boost_orders_updated_at' AND tgrelid = 'public.boost_orders'::regclass) THEN
    CREATE TRIGGER shop_boost_orders_updated_at BEFORE UPDATE ON public.boost_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_settings_updated_at' AND tgrelid = 'public.shop_settings'::regclass) THEN
    CREATE TRIGGER shop_settings_updated_at BEFORE UPDATE ON public.shop_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'shop_auth_user_profile' AND tgrelid = 'auth.users'::regclass) THEN
    CREATE TRIGGER shop_auth_user_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_active_ctv(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_ctv_for_category(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.purchase_product(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.purchase_product_batch(uuid, uuid, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.purchase_boost(uuid, uuid, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_boost_order(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_review_topup(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_balance(uuid, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_email_by_username(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.username_available(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_recent_purchases(integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_topup_leaderboard(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_ctv(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_ctv_for_category(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_product(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_product_batch(uuid, uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_boost(uuid, uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_boost_order(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_topup(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_balance(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_email_by_username(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.username_available(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_recent_purchases(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_topup_leaderboard(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated;

INSERT INTO public.categories (name, slug, sort_order) VALUES
  ('Blox Fruits', 'bloxfruits', 1),
  ('Random', 'random', 2),
  ('Robux', 'robux', 3),
  ('Gamepass', 'gamepass', 4),
  ('Khác', 'other', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.shop_settings (key, value) VALUES
  ('shop_title', 'DichVuRoblox4 - SHOP ACC BLOX FRUITS, ACC RANDOM, ROBUX UY TÍN'),
  ('shop_subtitle_1', 'Giao dịch tự động 24/7 – Mua là có ngay'),
  ('shop_subtitle_2', 'Bảo mật và giao dịch minh bạch'),
  ('shop_subtitle_3', 'Giá tốt – hỗ trợ khách hàng')
ON CONFLICT (key) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY shop_images_public_read ON storage.objects FOR SELECT TO public USING (bucket_id = 'images');
CREATE POLICY shop_images_admin_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'images' AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY shop_images_ctv_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = 'ctv' AND public.is_active_ctv((SELECT auth.uid())));

-- After the account is created and email-confirmed, run the bootstrap SQL
-- for the intended owner. Keep the email out of the shared migration history:
-- INSERT INTO public.user_roles (user_id, role)
-- SELECT id, 'admin'::public.app_role FROM auth.users
-- WHERE lower(email) = lower('OWNER_EMAIL') AND email_confirmed_at IS NOT NULL
-- ON CONFLICT (user_id, role) DO NOTHING;

COMMIT;
