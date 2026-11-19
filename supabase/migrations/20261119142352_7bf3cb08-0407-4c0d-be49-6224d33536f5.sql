CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION private.is_staff(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_staff(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users read own profile; owner reads all" ON public.profiles;
CREATE POLICY "Users read own profile; owner reads all" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Users read own roles; owner reads all" ON public.user_roles;
CREATE POLICY "Users read own roles; owner reads all" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Owner grants receptionist role" ON public.user_roles;
CREATE POLICY "Owner grants receptionist role" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (private.has_role(auth.uid(),'owner') AND role = 'receptionist');
DROP POLICY IF EXISTS "Owner removes receptionist role" ON public.user_roles;
CREATE POLICY "Owner removes receptionist role" ON public.user_roles FOR DELETE TO authenticated
  USING (private.has_role(auth.uid(),'owner') AND role = 'receptionist');
DROP POLICY IF EXISTS "Staff read settings" ON public.gym_settings;
CREATE POLICY "Staff read settings" ON public.gym_settings FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Owner updates settings" ON public.gym_settings;
CREATE POLICY "Owner updates settings" ON public.gym_settings FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(),'owner')) WITH CHECK (private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Staff read plans" ON public.membership_plans;
CREATE POLICY "Staff read plans" ON public.membership_plans FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Owner adds plans" ON public.membership_plans;
CREATE POLICY "Owner adds plans" ON public.membership_plans FOR INSERT TO authenticated WITH CHECK (private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Owner edits plans" ON public.membership_plans;
CREATE POLICY "Owner edits plans" ON public.membership_plans FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(),'owner')) WITH CHECK (private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Staff read members" ON public.members;
CREATE POLICY "Staff read members" ON public.members FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff add members" ON public.members;
CREATE POLICY "Staff add members" ON public.members FOR INSERT TO authenticated WITH CHECK (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff edit members" ON public.members;
CREATE POLICY "Staff edit members" ON public.members FOR UPDATE TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));
CREATE OR REPLACE FUNCTION public.members_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
BEGIN
  IF NEW.member_code IS DISTINCT FROM OLD.member_code THEN RAISE EXCEPTION 'Member ID cannot be changed'; END IF;
  IF NEW.is_archived IS DISTINCT FROM OLD.is_archived THEN
    IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(),'owner') THEN RAISE EXCEPTION 'Only the owner can archive members'; END IF;
    NEW.archived_at := CASE WHEN NEW.is_archived THEN now() ELSE NULL END;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.members_guard() FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Staff read memberships" ON public.memberships;
CREATE POLICY "Staff read memberships" ON public.memberships FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff create memberships" ON public.memberships;
CREATE POLICY "Staff create memberships" ON public.memberships FOR INSERT TO authenticated WITH CHECK (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Owner edits memberships" ON public.memberships;
CREATE POLICY "Owner edits memberships" ON public.memberships FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(),'owner')) WITH CHECK (private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Staff read payments" ON public.payments;
CREATE POLICY "Staff read payments" ON public.payments FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff record payments" ON public.payments;
CREATE POLICY "Staff record payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff read renewals" ON public.renewal_history;
CREATE POLICY "Staff read renewals" ON public.renewal_history FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff add renewals" ON public.renewal_history;
CREATE POLICY "Staff add renewals" ON public.renewal_history FOR INSERT TO authenticated WITH CHECK (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff read preferences" ON public.notification_preferences;
CREATE POLICY "Staff read preferences" ON public.notification_preferences FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Owner edits preferences" ON public.notification_preferences;
CREATE POLICY "Owner edits preferences" ON public.notification_preferences FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(),'owner')) WITH CHECK (private.has_role(auth.uid(),'owner'));
DROP POLICY IF EXISTS "Staff read message logs" ON public.whatsapp_message_logs;
CREATE POLICY "Staff read message logs" ON public.whatsapp_message_logs FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff log manual messages" ON public.whatsapp_message_logs;
CREATE POLICY "Staff log manual messages" ON public.whatsapp_message_logs FOR INSERT TO authenticated
  WITH CHECK (private.is_staff(auth.uid()) AND channel = 'manual');

DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.is_staff(uuid);