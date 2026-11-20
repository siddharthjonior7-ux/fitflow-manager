CREATE INDEX IF NOT EXISTS memberships_plan_idx ON public.memberships (plan_id);
CREATE INDEX IF NOT EXISTS memberships_renewed_from_idx ON public.memberships (renewed_from);
CREATE INDEX IF NOT EXISTS payments_member_idx ON public.payments (member_id);
CREATE INDEX IF NOT EXISTS renewal_history_member_idx ON public.renewal_history (member_id);
CREATE INDEX IF NOT EXISTS renewal_history_previous_idx ON public.renewal_history (previous_membership_id);
CREATE INDEX IF NOT EXISTS wa_logs_membership_idx ON public.whatsapp_message_logs (membership_id);