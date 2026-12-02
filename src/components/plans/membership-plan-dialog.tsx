import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MembershipPlanRecord } from "@/lib/gym-queries";

export type MembershipPlanDraft = {
  name: string;
  durationMonths: string;
  priceMen: string;
  priceWomen: string;
  isActive: boolean;
};

type MembershipPlanDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlanRecord | null;
  isSaving: boolean;
  onSubmit: (draft: MembershipPlanDraft) => Promise<void>;
};

function makeDraft(plan: MembershipPlanRecord | null): MembershipPlanDraft {
  return {
    name: plan?.name ?? "",
    durationMonths: plan ? String(plan.duration_months) : "",
    priceMen: plan ? String(plan.price_men) : "",
    priceWomen: plan ? String(plan.price_women) : "",
    isActive: plan?.is_active ?? true,
  };
}

export function MembershipPlanDialog({
  open,
  onOpenChange,
  plan,
  isSaving,
  onSubmit,
}: MembershipPlanDialogProps) {
  const [draft, setDraft] = useState<MembershipPlanDraft>(() => makeDraft(plan));

  useEffect(() => {
    if (open) setDraft(makeDraft(plan));
  }, [open, plan]);

  function update<K extends keyof MembershipPlanDraft>(key: K, value: MembershipPlanDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const months = Number(draft.durationMonths);
    const menPrice = Number(draft.priceMen);
    const womenPrice = Number(draft.priceWomen);
    if (!draft.name.trim()) {
      toast.error("Enter a name for this plan.");
      return;
    }
    if (!Number.isInteger(months) || months < 1) {
      toast.error("Plan duration must be at least one whole month.");
      return;
    }
    if (![menPrice, womenPrice].every((price) => Number.isFinite(price) && price >= 0)) {
      toast.error("Both prices must be zero or more.");
      return;
    }
    await onSubmit(draft);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="fitness-display text-2xl">{plan ? "Edit membership plan" : "Add membership plan"}</DialogTitle>
          <DialogDescription>Prices apply to new memberships. Existing memberships keep their saved amount.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="plan-name">Plan name</Label>
            <Input id="plan-name" value={draft.name} onChange={(event) => update("name", event.target.value)} maxLength={80} required placeholder="For example, 3 Months" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plan-duration">Duration in months</Label>
            <Input id="plan-duration" type="number" min={1} step={1} inputMode="numeric" value={draft.durationMonths} onChange={(event) => update("durationMonths", event.target.value)} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="plan-men-price">Men’s price (₹)</Label>
              <Input id="plan-men-price" type="number" min={0} step={1} inputMode="numeric" value={draft.priceMen} onChange={(event) => update("priceMen", event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-women-price">Women’s price (₹)</Label>
              <Input id="plan-women-price" type="number" min={0} step={1} inputMode="numeric" value={draft.priceWomen} onChange={(event) => update("priceWomen", event.target.value)} required />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Label htmlFor="plan-active">Available for new memberships</Label>
            <Switch id="plan-active" checked={draft.isActive} onCheckedChange={(checked) => update("isActive", checked)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
            <Button type="submit" disabled={isSaving}>{isSaving ? "Saving…" : plan ? "Save plan" : "Add plan"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}