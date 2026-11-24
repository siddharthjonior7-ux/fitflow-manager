import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  formatInr,
  getMembershipPrice,
  normalizeIndianMobile,
  todayInKolkata,
  type MemberGender,
  type MembershipPlan,
} from "@/lib/member-workflows";
import type { Database } from "@/integrations/supabase/types";

type MemberRecord = Database["public"]["Tables"]["members"]["Row"];

export type MemberFormDraft = {
  fullName: string;
  mobile: string;
  gender: MemberGender;
  email: string;
  age: string;
  address: string;
  emergencyContact: string;
  notes: string;
  whatsappConsent: boolean;
  joiningDate: string;
  planId: string;
  startDate: string;
  discount: string;
};

type MemberFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: MembershipPlan[];
  isOwner: boolean;
  member: MemberRecord | null;
  isSaving: boolean;
  onSubmit: (draft: MemberFormDraft) => Promise<void>;
};

function newDraft(plans: MembershipPlan[], member: MemberRecord | null): MemberFormDraft {
  const today = todayInKolkata();
  return {
    fullName: member?.full_name ?? "",
    mobile: member?.mobile.replace(/^\+91/, "") ?? "",
    gender: member?.gender ?? "men",
    email: member?.email ?? "",
    age: member?.age == null ? "" : String(member.age),
    address: member?.address ?? "",
    emergencyContact: member?.emergency_contact ?? "",
    notes: member?.notes ?? "",
    whatsappConsent: member?.whatsapp_consent ?? false,
    joiningDate: member?.joining_date ?? today,
    planId: plans.find((plan) => plan.is_active)?.id ?? "",
    startDate: today,
    discount: "0",
  };
}

export function MemberFormDialog({
  open,
  onOpenChange,
  plans,
  isOwner,
  member,
  isSaving,
  onSubmit,
}: MemberFormDialogProps) {
  const [draft, setDraft] = useState<MemberFormDraft>(() => newDraft(plans, member));

  useEffect(() => {
    if (open) setDraft(newDraft(plans, member));
  }, [open, member, plans]);

  const selectedPlan = plans.find((plan) => plan.id === draft.planId);
  const listPrice = selectedPlan ? getMembershipPrice(selectedPlan, draft.gender) : 0;
  const discount = isOwner && !member ? Number(draft.discount) || 0 : 0;
  const finalPrice = Math.max(0, listPrice - discount);

  function update<K extends keyof MemberFormDraft>(key: K, value: MemberFormDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalizeIndianMobile(draft.mobile)) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!member && !draft.planId) {
      toast.error("Choose an active membership plan.");
      return;
    }
    const age = draft.age.trim();
    if (age && (!/^\d+$/.test(age) || Number(age) < 5 || Number(age) > 120)) {
      toast.error("Age must be between 5 and 120.");
      return;
    }
    if (discount < 0 || discount > listPrice) {
      toast.error("Discount cannot exceed the membership price.");
      return;
    }
    await onSubmit(draft);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="fitness-display text-2xl">
            {member ? "Edit member" : "Add new member"}
          </DialogTitle>
          <DialogDescription>
            {member
              ? "Update this member’s contact and profile details."
              : "Register a member and save their first membership period."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void submit(event)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-full-name">Full name</Label>
              <Input
                id="member-full-name"
                value={draft.fullName}
                onChange={(event) => update("fullName", event.target.value)}
                maxLength={120}
                required
                autoComplete="name"
                placeholder="Member’s full name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-mobile">Mobile number</Label>
              <div className="flex h-9 items-center rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                <span className="border-r border-input px-3 text-sm text-muted-foreground">+91</span>
                <Input
                  id="member-mobile"
                  className="h-full rounded-none border-0 shadow-none focus-visible:ring-0"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={14}
                  value={draft.mobile}
                  onChange={(event) => update("mobile", event.target.value)}
                  required
                  placeholder="10-digit number"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-gender">Gender</Label>
              <Select value={draft.gender} onValueChange={(value) => update("gender", value as MemberGender)}>
                <SelectTrigger id="member-gender"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="men">Men</SelectItem>
                  <SelectItem value="women">Women</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-email">Email <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="member-email"
                type="email"
                autoComplete="email"
                value={draft.email}
                onChange={(event) => update("email", event.target.value)}
                placeholder="name@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-age">Age <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="member-age"
                type="number"
                min={5}
                max={120}
                step={1}
                inputMode="numeric"
                value={draft.age}
                onChange={(event) => update("age", event.target.value)}
                placeholder="Age"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-emergency">Emergency contact <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="member-emergency"
                type="tel"
                value={draft.emergencyContact}
                onChange={(event) => update("emergencyContact", event.target.value)}
                placeholder="Contact number"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-joining-date">Joining date</Label>
              <Input
                id="member-joining-date"
                type="date"
                value={draft.joiningDate}
                onChange={(event) => update("joiningDate", event.target.value)}
                required
              />
            </div>
            {!member && (
              <div className="space-y-2">
                <Label htmlFor="member-start-date">Membership start date</Label>
                <Input
                  id="member-start-date"
                  type="date"
                  value={draft.startDate}
                  onChange={(event) => update("startDate", event.target.value)}
                  required
                />
              </div>
            )}
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="member-address">Address <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="member-address"
                value={draft.address}
                onChange={(event) => update("address", event.target.value)}
                maxLength={240}
                placeholder="Area, city"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="member-notes">Notes <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea
                id="member-notes"
                rows={2}
                maxLength={1000}
                value={draft.notes}
                onChange={(event) => update("notes", event.target.value)}
                placeholder="Notes for staff"
              />
            </div>
          </div>

          <div className="flex items-start gap-3 border border-border p-3">
            <Checkbox
              id="member-whatsapp-consent"
              checked={draft.whatsappConsent}
              onCheckedChange={(checked) => update("whatsappConsent", checked === true)}
            />
            <div className="space-y-1">
              <Label htmlFor="member-whatsapp-consent" className="cursor-pointer">WhatsApp message consent</Label>
              <p className="text-xs leading-5 text-muted-foreground">Record consent only when the member agrees to receive gym messages.</p>
            </div>
          </div>

          {!member && (
            <div className="space-y-4 border-t border-border pt-4">
              <div className="space-y-2">
                <Label htmlFor="member-plan">Membership plan</Label>
                <Select value={draft.planId} onValueChange={(value) => update("planId", value)}>
                  <SelectTrigger id="member-plan"><SelectValue placeholder="Choose a plan" /></SelectTrigger>
                  <SelectContent>
                    {plans.filter((plan) => plan.is_active).map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>{plan.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedPlan && (
                <div className="flex flex-wrap items-end justify-between gap-4 border border-border bg-muted/20 p-4">
                  <div>
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Membership price</p>
                    <p className="fitness-display mt-1 text-3xl text-foreground">{formatInr(finalPrice)}</p>
                    {discount > 0 && <p className="mt-1 text-xs text-muted-foreground">List price {formatInr(listPrice)} · discount {formatInr(discount)}</p>}
                  </div>
                  {isOwner && (
                    <div className="w-32 space-y-2">
                      <Label htmlFor="member-discount">Owner discount (₹)</Label>
                      <Input
                        id="member-discount"
                        type="number"
                        min={0}
                        max={listPrice}
                        step={1}
                        value={draft.discount}
                        onChange={(event) => update("discount", event.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving || (!member && plans.filter((plan) => plan.is_active).length === 0)}>
              {isSaving ? "Saving…" : member ? "Save changes" : "Save member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}