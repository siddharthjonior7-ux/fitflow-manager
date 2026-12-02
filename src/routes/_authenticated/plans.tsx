import { useState } from "react";
import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleDollarSign, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { MembershipPlanDialog, type MembershipPlanDraft } from "@/components/plans/membership-plan-dialog";
import { Button } from "@/components/ui/button";
import { membershipPlansQueryOptions, type MembershipPlanRecord } from "@/lib/gym-queries";
import { formatInr } from "@/lib/member-workflows";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/plans")({
  head: () => ({
    meta: [
      { title: "Membership plans | MARVEL FITNESS" },
      { name: "description", content: "View and manage MARVEL FITNESS membership durations and prices." },
      { property: "og:title", content: "Membership plans | MARVEL FITNESS" },
      { property: "og:description", content: "Membership durations and pricing for MARVEL FITNESS in Ratanpur, Kanpur." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(membershipPlansQueryOptions()),
  component: MembershipPlansPage,
});

function MembershipPlansPage() {
  const { roles } = useRouteContext({ from: "/_authenticated" });
  const isOwner = roles.includes("owner");
  const queryClient = useQueryClient();
  const { data: plans } = useSuspenseQuery(membershipPlansQueryOptions());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<MembershipPlanRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const activePlans = plans.filter((plan) => plan.is_active).length;

  function openAddPlan() {
    setSelectedPlan(null);
    setDialogOpen(true);
  }

  function openEditPlan(plan: MembershipPlanRecord) {
    setSelectedPlan(plan);
    setDialogOpen(true);
  }

  async function savePlan(draft: MembershipPlanDraft) {
    const duration = Number(draft.durationMonths);
    const menPrice = Number(draft.priceMen);
    const womenPrice = Number(draft.priceWomen);
    if (!Number.isInteger(duration) || duration < 1 || !Number.isFinite(menPrice) || menPrice < 0 || !Number.isFinite(womenPrice) || womenPrice < 0) {
      toast.error("Check the duration and both prices, then try again.");
      return;
    }

    const values = {
      name: draft.name.trim(),
      duration_months: duration,
      price_men: menPrice,
      price_women: womenPrice,
      is_active: draft.isActive,
    };

    setIsSaving(true);
    try {
      if (selectedPlan) {
        const { error } = await supabase.from("membership_plans").update(values).eq("id", selectedPlan.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("membership_plans").insert(values);
        if (error) throw error;
      }
      await queryClient.invalidateQueries({ queryKey: ["membership-plans"] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setDialogOpen(false);
      setSelectedPlan(null);
      toast.success(selectedPlan ? "Membership plan updated." : "Membership plan added.");
    } catch (error) {
      const message = error && typeof error === "object" && "code" in error && error.code === "23505"
        ? "A plan already uses that duration."
        : error instanceof Error ? error.message : "Could not save this plan.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Pricing and durations</p>
          <h1 className="fitness-display mt-1 text-4xl sm:text-5xl">Membership plans</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Saved prices stay with each member’s existing membership.</p>
        </div>
        {isOwner && <Button type="button" onClick={openAddPlan} className="w-full sm:w-auto"><Plus className="size-4" aria-hidden="true" /> Add plan</Button>}
      </div>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-border py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center border border-primary/40 bg-primary/10 text-primary"><BadgeCheck className="size-5" aria-hidden="true" /></span>
          <div><p className="text-xs font-semibold uppercase text-muted-foreground">Available plans</p><p className="fitness-display text-2xl">{activePlans}</p></div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center border border-border bg-muted/40 text-muted-foreground"><CircleDollarSign className="size-5" aria-hidden="true" /></span>
          <div><p className="text-xs font-semibold uppercase text-muted-foreground">All durations</p><p className="fitness-display text-2xl">{plans.length}</p></div>
        </div>
        {!isOwner && <p className="text-sm text-muted-foreground">Only the gym owner can change plan prices.</p>}
      </div>

      {plans.length === 0 ? (
        <div className="border-y border-border py-14 text-center">
          <p className="fitness-display text-2xl">No plans available</p>
          {isOwner && <Button type="button" className="mt-5" onClick={openAddPlan}><Plus className="size-4" aria-hidden="true" /> Add first plan</Button>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className="flex min-h-52 flex-col border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-muted-foreground">{plan.duration_months} {plan.duration_months === 1 ? "month" : "months"}</p>
                  <h2 className="fitness-display mt-1 text-2xl">{plan.name}</h2>
                </div>
                <span className={`shrink-0 border px-2 py-1 text-[11px] font-semibold ${plan.is_active ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"}`}>
                  {plan.is_active ? "Available" : "Inactive"}
                </span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4">
                <div><p className="text-xs font-semibold uppercase text-muted-foreground">Men</p><p className="fitness-display mt-1 text-2xl">{formatInr(plan.price_men)}</p></div>
                <div><p className="text-xs font-semibold uppercase text-muted-foreground">Women</p><p className="fitness-display mt-1 text-2xl">{formatInr(plan.price_women)}</p></div>
              </div>
              {isOwner && (
                <div className="mt-auto flex justify-end pt-4">
                  <Button type="button" variant="outline" size="sm" onClick={() => openEditPlan(plan)}><Pencil className="size-4" aria-hidden="true" /> Edit plan</Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {isOwner && (
        <MembershipPlanDialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setSelectedPlan(null);
          }}
          plan={selectedPlan}
          isSaving={isSaving}
          onSubmit={savePlan}
        />
      )}
    </section>
  );
}