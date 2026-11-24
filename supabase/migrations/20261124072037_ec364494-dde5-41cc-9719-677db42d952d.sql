CREATE OR REPLACE FUNCTION public.register_member_with_membership(
  p_full_name text,
  p_mobile text,
  p_gender public.member_gender,
  p_email text,
  p_age integer,
  p_address text,
  p_emergency_contact text,
  p_notes text,
  p_whatsapp_consent boolean,
  p_joining_date date,
  p_plan_id uuid,
  p_start_date date,
  p_discount numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _plan public.membership_plans%ROWTYPE;
  _member_id uuid;
  _price numeric(10,2);
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Only authorized gym staff can register members';
  END IF;

  IF p_discount IS NULL OR p_discount < 0 THEN
    RAISE EXCEPTION 'Discount must be zero or greater';
  END IF;

  IF p_discount > 0 AND NOT public.has_role(auth.uid(), 'owner') THEN
    RAISE EXCEPTION 'Only the owner can apply a discount';
  END IF;

  SELECT * INTO _plan
  FROM public.membership_plans
  WHERE id = p_plan_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose an active membership plan';
  END IF;

  _price := CASE WHEN p_gender = 'men' THEN _plan.price_men ELSE _plan.price_women END;

  IF p_discount > _price THEN
    RAISE EXCEPTION 'Discount cannot exceed the plan price';
  END IF;

  INSERT INTO public.members (
    full_name, mobile, gender, email, age, address, emergency_contact,
    notes, whatsapp_consent, joining_date
  ) VALUES (
    trim(p_full_name), p_mobile, p_gender, nullif(trim(coalesce(p_email, '')), ''),
    p_age, nullif(trim(coalesce(p_address, '')), ''),
    nullif(trim(coalesce(p_emergency_contact, '')), ''),
    nullif(trim(coalesce(p_notes, '')), ''), coalesce(p_whatsapp_consent, false), p_joining_date
  )
  RETURNING id INTO _member_id;

  INSERT INTO public.memberships (
    member_id, plan_id, plan_name, duration_months, start_date, end_date,
    original_price, discount
  ) VALUES (
    _member_id, _plan.id, _plan.name, _plan.duration_months, p_start_date,
    (p_start_date + make_interval(months => _plan.duration_months) - interval '1 day')::date,
    _price, p_discount
  );

  RETURN _member_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_member_with_membership(text, text, public.member_gender, text, integer, text, text, text, boolean, date, uuid, date, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_member_with_membership(text, text, public.member_gender, text, integer, text, text, text, boolean, date, uuid, date, numeric) TO authenticated;