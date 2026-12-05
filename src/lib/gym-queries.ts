import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type MemberRecord = Database["public"]["Tables"]["members"]["Row"];
export type MembershipRecord = Database["public"]["Tables"]["memberships"]["Row"];
export type MembershipPlanRecord = Database["public"]["Tables"]["membership_plans"]["Row"];
export type PaymentRecord = Database["public"]["Tables"]["payments"]["Row"];

export const memberRecordsQueryOptions = () =>
  queryOptions({
    queryKey: ["members"],
    queryFn: async () => {
      const [membersResult, membershipsResult, plansResult] = await Promise.all([
        supabase.from("members").select("*").order("full_name", { ascending: true }),
        supabase
          .from("memberships")
          .select("*")
          .order("start_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase.from("membership_plans").select("*").order("duration_months", { ascending: true }),
      ]);

      if (membersResult.error) throw membersResult.error;
      if (membershipsResult.error) throw membershipsResult.error;
      if (plansResult.error) throw plansResult.error;

      return {
        members: membersResult.data,
        memberships: membershipsResult.data,
        plans: plansResult.data,
      };
    },
  });

export const membershipPlansQueryOptions = () =>
  queryOptions({
    queryKey: ["membership-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("membership_plans")
        .select("*")
        .order("duration_months", { ascending: true });

      if (error) throw error;
      return data;
    },
  });

export const feesQueryOptions = () =>
  queryOptions({
    queryKey: ["fees"],
    queryFn: async () => {
      const [overviewResult, paymentsResult] = await Promise.all([
        supabase.from("membership_overview").select("*").order("start_date", { ascending: false }),
        supabase.from("payments").select("*").order("paid_at", { ascending: false }),
      ]);

      if (overviewResult.error) throw overviewResult.error;
      if (paymentsResult.error) throw paymentsResult.error;

      return {
        memberships: overviewResult.data,
        payments: paymentsResult.data,
      };
    },
  });