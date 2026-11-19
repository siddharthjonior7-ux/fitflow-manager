REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

CREATE TYPE public.app_role AS ENUM ('owner','receptionist');
CREATE TYPE public.member_gender AS ENUM ('men','women');
CREATE TYPE public.payment_method AS ENUM ('cash','upi','bank_transfer','other');
CREATE TYPE public.message_status AS ENUM ('pending','sent','failed');
CREATE TYPE public.message_channel AS ENUM ('manual','api');
CREATE TYPE public.message_kind AS ENUM ('expiry_reminder','pending_fee','overdue_fee','renewal_reminder','payment_confirmation');

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;

CREATE POLICY "Users read own profile; owner reads all" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(),'owner'));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Users read own roles; owner reads all" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'owner'));
CREATE POLICY "Owner grants receptionist role" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'owner') AND role = 'receptionist');
CREATE POLICY "Owner removes receptionist role" ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'owner') AND role = 'receptionist');

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name',''), COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone), NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.assign_owner_by_email(_email text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid;
BEGIN
  SELECT id INTO _uid FROM auth.users WHERE lower(email) = lower(trim(_email));
  IF _uid IS NULL THEN RAISE EXCEPTION 'No account found for %', _email; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (_uid, 'owner') ON CONFLICT DO NOTHING;
  RETURN _uid;
END; $$;
REVOKE EXECUTE ON FUNCTION public.assign_owner_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_owner_by_email(text) TO service_role;

-- Gym settings (single row)
CREATE TABLE public.gym_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  gym_name text NOT NULL,
  address text NOT NULL,
  gym_instagram text,
  owner_name text,
  owner_instagram text,
  currency text NOT NULL DEFAULT 'INR',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  overdue_grace_days integer NOT NULL DEFAULT 7 CHECK (overdue_grace_days BETWEEN 0 AND 90),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.gym_settings TO authenticated;
GRANT ALL ON public.gym_settings TO service_role;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read settings" ON public.gym_settings FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Owner updates settings" ON public.gym_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE TRIGGER gym_settings_updated BEFORE UPDATE ON public.gym_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.gym_settings (gym_name, address, gym_instagram, owner_name, owner_instagram)
VALUES ('MARVEL FITNESS','Ratanpur, KDA Dream Road, Kanpur, Uttar Pradesh – 208020, India','marvelfitnesratanpur','Prashant Yadav','prashantyadav5662');

-- Plans
CREATE TABLE public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  duration_months integer NOT NULL UNIQUE CHECK (duration_months > 0),
  price_men numeric(10,2) NOT NULL CHECK (price_men >= 0),
  price_women numeric(10,2) NOT NULL CHECK (price_women >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.membership_plans TO authenticated;
GRANT ALL ON public.membership_plans TO service_role;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read plans" ON public.membership_plans FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Owner adds plans" ON public.membership_plans FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE POLICY "Owner edits plans" ON public.membership_plans FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE TRIGGER plans_updated BEFORE UPDATE ON public.membership_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.membership_plans (name, duration_months, price_men, price_women) VALUES
 ('1 Month',1,800,600),('3 Months',3,2250,1800),('6 Months',6,4000,3500),('12 Months',12,6000,5500);

-- Members
CREATE SEQUENCE public.member_code_seq START 1;
GRANT USAGE ON SEQUENCE public.member_code_seq TO authenticated, service_role;
CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_code text NOT NULL UNIQUE DEFAULT ('MF-' || lpad(nextval('public.member_code_seq')::text, 4, '0')),
  full_name text NOT NULL CHECK (length(trim(full_name)) > 0),
  mobile text NOT NULL CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
  gender public.member_gender NOT NULL,
  email text,
  age integer CHECK (age IS NULL OR age BETWEEN 5 AND 120),
  address text,
  emergency_contact text,
  notes text,
  joining_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  whatsapp_consent boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX members_mobile_idx ON public.members (mobile);
GRANT SELECT, INSERT, UPDATE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read members" ON public.members FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff add members" ON public.members FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff edit members" ON public.members FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE OR REPLACE FUNCTION public.members_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.member_code IS DISTINCT FROM OLD.member_code THEN RAISE EXCEPTION 'Member ID cannot be changed'; END IF;
  IF NEW.is_archived IS DISTINCT FROM OLD.is_archived THEN
    IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'owner') THEN RAISE EXCEPTION 'Only the owner can archive members'; END IF;
    NEW.archived_at := CASE WHEN NEW.is_archived THEN now() ELSE NULL END;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;
CREATE TRIGGER members_guard BEFORE UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.members_guard();

-- Memberships
CREATE TABLE public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  plan_id uuid REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  plan_name text NOT NULL,
  duration_months integer NOT NULL CHECK (duration_months > 0),
  start_date date NOT NULL,
  end_date date NOT NULL,
  original_price numeric(10,2) NOT NULL CHECK (original_price >= 0),
  discount numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  final_amount numeric(10,2) GENERATED ALWAYS AS (original_price - discount) STORED,
  renewed_from uuid REFERENCES public.memberships(id),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (discount <= original_price),
  CHECK (end_date > start_date)
);
CREATE INDEX memberships_member_idx ON public.memberships (member_id);
CREATE INDEX memberships_end_idx ON public.memberships (end_date);
GRANT SELECT, INSERT, UPDATE ON public.memberships TO authenticated;
GRANT ALL ON public.memberships TO service_role;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read memberships" ON public.memberships FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff create memberships" ON public.memberships FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Owner edits memberships" ON public.memberships FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE OR REPLACE FUNCTION public.memberships_set_end() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.end_date := (NEW.start_date + make_interval(months => NEW.duration_months) - interval '1 day')::date;
  IF TG_OP = 'UPDATE' AND NEW.original_price IS DISTINCT FROM OLD.original_price
     AND EXISTS (SELECT 1 FROM public.payments WHERE membership_id = NEW.id) THEN
    RAISE EXCEPTION 'Price cannot change after payments were recorded';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;

-- Payments (append-only)
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES public.memberships(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  method public.payment_method NOT NULL,
  transaction_ref text,
  notes text,
  idempotency_key uuid NOT NULL UNIQUE,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payments_txn_ref_uniq ON public.payments (lower(transaction_ref)) WHERE transaction_ref IS NOT NULL AND transaction_ref <> '';
CREATE INDEX payments_membership_idx ON public.payments (membership_id);
CREATE INDEX payments_paid_at_idx ON public.payments (paid_at);
GRANT SELECT, INSERT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read payments" ON public.payments FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff record payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.payments_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _final numeric; _member uuid; _paid numeric;
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Payment history cannot be changed or deleted'; END IF;
  SELECT final_amount, member_id INTO _final, _member FROM public.memberships WHERE id = NEW.membership_id FOR UPDATE;
  IF NEW.member_id <> _member THEN RAISE EXCEPTION 'Payment member does not match membership'; END IF;
  SELECT COALESCE(sum(amount),0) INTO _paid FROM public.payments WHERE membership_id = NEW.membership_id;
  IF _paid + NEW.amount > _final THEN RAISE EXCEPTION 'Payment exceeds outstanding balance of %', _final - _paid; END IF;
  NEW.recorded_by := COALESCE(auth.uid(), NEW.recorded_by);
  RETURN NEW;
END; $$;
CREATE TRIGGER payments_guard_ins BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.payments_guard();
CREATE TRIGGER payments_guard_mod BEFORE UPDATE OR DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.payments_guard();

CREATE TRIGGER memberships_set_end BEFORE INSERT OR UPDATE ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.memberships_set_end();

-- Renewal history
CREATE TABLE public.renewal_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  previous_membership_id uuid REFERENCES public.memberships(id),
  new_membership_id uuid NOT NULL UNIQUE REFERENCES public.memberships(id),
  renewed_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.renewal_history TO authenticated;
GRANT ALL ON public.renewal_history TO service_role;
ALTER TABLE public.renewal_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read renewals" ON public.renewal_history FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff add renewals" ON public.renewal_history FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- Notification preferences
CREATE TABLE public.notification_preferences (
  kind public.message_kind PRIMARY KEY,
  auto_send boolean NOT NULL DEFAULT false,
  days_before integer CHECK (days_before IS NULL OR days_before BETWEEN 0 AND 60),
  min_days_between integer NOT NULL DEFAULT 3 CHECK (min_days_between BETWEEN 0 AND 60),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read preferences" ON public.notification_preferences FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Owner edits preferences" ON public.notification_preferences FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));
CREATE TRIGGER prefs_updated BEFORE UPDATE ON public.notification_preferences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.notification_preferences (kind, days_before) VALUES
 ('expiry_reminder',7),('pending_fee',NULL),('overdue_fee',NULL),('renewal_reminder',3),('payment_confirmation',NULL);

-- WhatsApp logs
CREATE TABLE public.whatsapp_message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  membership_id uuid REFERENCES public.memberships(id),
  kind public.message_kind NOT NULL,
  channel public.message_channel NOT NULL,
  phone text NOT NULL,
  body text NOT NULL,
  status public.message_status NOT NULL DEFAULT 'pending',
  provider_message_id text UNIQUE,
  error text,
  sent_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wa_logs_member_idx ON public.whatsapp_message_logs (member_id, kind, created_at DESC);
GRANT SELECT, INSERT ON public.whatsapp_message_logs TO authenticated;
GRANT ALL ON public.whatsapp_message_logs TO service_role;
ALTER TABLE public.whatsapp_message_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read message logs" ON public.whatsapp_message_logs FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff log manual messages" ON public.whatsapp_message_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()) AND channel = 'manual');
CREATE TRIGGER wa_logs_updated BEFORE UPDATE ON public.whatsapp_message_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Status view (membership status and payment status are separate columns)
CREATE VIEW public.membership_overview WITH (security_invoker = true) AS
SELECT m.id AS membership_id, m.member_id, mem.member_code, mem.full_name, mem.mobile, mem.gender, mem.is_archived,
  m.plan_name, m.duration_months, m.start_date, m.end_date, m.original_price, m.discount, m.final_amount,
  COALESCE(p.paid,0) AS amount_paid, m.final_amount - COALESCE(p.paid,0) AS amount_due, p.last_paid_at,
  CASE WHEN m.end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date THEN 'active' ELSE 'expired' END AS membership_status,
  CASE WHEN COALESCE(p.paid,0) >= m.final_amount THEN 'paid'
       WHEN (now() AT TIME ZONE 'Asia/Kolkata')::date > m.start_date + (SELECT overdue_grace_days FROM public.gym_settings LIMIT 1) THEN 'overdue'
       WHEN COALESCE(p.paid,0) > 0 THEN 'partial'
       ELSE 'pending' END AS payment_status
FROM public.memberships m
JOIN public.members mem ON mem.id = m.member_id
LEFT JOIN (SELECT membership_id, sum(amount) AS paid, max(paid_at) AS last_paid_at FROM public.payments GROUP BY membership_id) p ON p.membership_id = m.id;
GRANT SELECT ON public.membership_overview TO authenticated;
GRANT SELECT ON public.membership_overview TO service_role;