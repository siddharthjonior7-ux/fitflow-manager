import { useMemo, useState, type MouseEvent } from "react";
import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, CalendarDays, Pencil, Search, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";

import { MemberFormDialog, type MemberFormDraft } from "@/components/members/member-form-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { memberRecordsQueryOptions, type MemberRecord, type MembershipRecord } from "@/lib/gym-queries";
import {
  formatIndianDate,
  formatInr,
  isMembershipActive,
  normalizeIndianMobile,
  todayInKolkata,
} from "@/lib/member-workflows";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/members")({
  head: () => ({
    meta: [
      { title: "Members | MARVEL FITNESS" },
      { name: "description", content: "Search, register, update, and review MARVEL FITNESS members." },
      { property: "og:title", content: "Members | MARVEL FITNESS" },
      { property: "og:description", content: "Member records and membership status for MARVEL FITNESS staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(memberRecordsQueryOptions()),
  component: MembersPage,
});

type MemberView = "all" | "active" | "expired" | "archived";

function MembersPage() {
  const { roles } = useRouteContext({ from: "/_authenticated" });
  const isOwner = roles.includes("owner");
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(memberRecordsQueryOptions());
  const [view, setView] = useState<MemberView>("active");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<MemberRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const today = todayInKolkata();

  const latestMemberships = useMemo(() => {
    const latest = new Map<string, MembershipRecord>();
    for (const membership of data.memberships) {
      if (!latest.has(membership.member_id)) latest.set(membership.member_id, membership);
    }
    return latest;
  }, [data.memberships]);

  const activeCount = data.members.filter((member) =>
    !member.is_archived && isMembershipActive(latestMemberships.get(member.id)?.end_date ?? "", today),
  ).length;
  const expiredCount = data.members.filter((member) =>
    !member.is_archived && !isMembershipActive(latestMemberships.get(member.id)?.end_date ?? "", today),
  ).length;
  const archivedCount = data.members.filter((member) => member.is_archived).length;

  const visibleMembers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return data.members.filter((member) => {
      const membershipActive = isMembershipActive(latestMemberships.get(member.id)?.end_date ?? "", today);
      const matchesView =
        view === "all" ||
        (view === "archived" && member.is_archived) ||
        (view === "active" && !member.is_archived && membershipActive) ||
        (view === "expired" && !member.is_archived && !membershipActive);
      const matchesSearch =
        !normalizedSearch ||
        member.full_name.toLowerCase().includes(normalizedSearch) ||
        member.member_code.toLowerCase().includes(normalizedSearch) ||
        member.mobile.includes(normalizedSearch);
      return matchesView && matchesSearch;
    });
  }, [data.members, latestMemberships, search, today, view]);

  function openNewMember() {
    setEditingMember(null);
    setFormOpen(true);
  }

  function openEditMember(member: MemberRecord) {
    setEditingMember(member);
    setFormOpen(true);
  }

  async function saveMember(draft: MemberFormDraft) {
    const mobile = normalizeIndianMobile(draft.mobile);
    if (!mobile) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    const age = draft.age.trim() ? Number(draft.age) : null;
    const profile = {
      full_name: draft.fullName.trim(),
      mobile,
      gender: draft.gender,
      email: draft.email.trim() || null,
      age,
      address: draft.address.trim() || null,
      emergency_contact: draft.emergencyContact.trim() || null,
      notes: draft.notes.trim() || null,
      whatsapp_consent: draft.whatsappConsent,
      joining_date: draft.joiningDate,
    };

    setIsSaving(true);
    try {
      if (editingMember) {
        const { error } = await supabase.from("members").update(profile).eq("id", editingMember.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc("register_member_with_membership", {
          p_full_name: profile.full_name,
          p_mobile: profile.mobile,
          p_gender: profile.gender,
          p_email: profile.email ?? "",
          p_age: age === null ? (null as unknown as number) : age,
          p_address: profile.address ?? "",
          p_emergency_contact: profile.emergency_contact ?? "",
          p_notes: profile.notes ?? "",
          p_whatsapp_consent: profile.whatsapp_consent,
          p_joining_date: profile.joining_date,
          p_plan_id: draft.planId,
          p_start_date: draft.startDate,
          p_discount: isOwner ? Number(draft.discount) || 0 : 0,
        });
        if (error) throw error;
      }

      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setFormOpen(false);
      setEditingMember(null);
      toast.success(editingMember ? "Member details updated." : "Member and first membership saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this member.");
    } finally {
      setIsSaving(false);
    }
  }

  async function setArchived(member: MemberRecord, archived: boolean) {
    setIsSaving(true);
    try {
      const { error } = await supabase.from("members").update({ is_archived: archived }).eq("id", member.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setArchiveTarget(null);
      toast.success(archived ? `${member.full_name} was archived.` : `${member.full_name} was restored.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this member.");
    } finally {
      setIsSaving(false);
    }
  }

  function confirmArchive(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (archiveTarget) void setArchived(archiveTarget, true);
  }

  const views: Array<{ value: MemberView; label: string; count: number }> = [
    { value: "active", label: "Active", count: activeCount },
    { value: "expired", label: "Expired", count: expiredCount },
    { value: "archived", label: "Archived", count: archivedCount },
    { value: "all", label: "All members", count: data.members.length },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Gym records</p>
          <h1 className="fitness-display mt-1 text-4xl sm:text-5xl">Members</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Member details and membership dates, in one place.</p>
        </div>
        <Button type="button" onClick={openNewMember} className="w-full sm:w-auto">
          <UserRoundPlus className="size-4" aria-hidden="true" /> Add member
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 border-y border-border py-4 sm:grid-cols-4">
        <Summary label="Total records" value={data.members.length} />
        <Summary label="Active memberships" value={activeCount} />
        <Summary label="Expired memberships" value={expiredCount} />
        <Summary label="Archived members" value={archivedCount} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Member status">
          {views.map((item) => (
            <Button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={view === item.value}
              variant={view === item.value ? "default" : "outline"}
              size="sm"
              onClick={() => setView(item.value)}
            >
              {item.label}<span className="ml-1 tabular-nums opacity-75">{item.count}</span>
            </Button>
          ))}
        </div>
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Search members"
            className="pl-9"
            placeholder="Search name, member ID, or mobile"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {visibleMembers.length === 0 ? (
        <div className="border-y border-border py-14 text-center">
          <p className="fitness-display text-2xl">{data.members.length === 0 ? "No members yet" : "No matching members"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {data.members.length === 0 ? "Register the first member to start the gym records." : "Try another name, member ID, or mobile number."}
          </p>
          {data.members.length === 0 && <Button type="button" onClick={openNewMember} className="mt-5"><UserRoundPlus className="size-4" aria-hidden="true" /> Add first member</Button>}
        </div>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {visibleMembers.map((member) => {
            const membership = latestMemberships.get(member.id);
            const membershipActive = membership ? isMembershipActive(membership.end_date, today) : false;
            const status = member.is_archived ? "Archived" : !membership ? "No membership" : membershipActive ? "Active" : "Expired";
            return (
              <article key={member.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{member.full_name}</h2>
                    <span className="border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{member.member_code}</span>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold ${member.is_archived ? "bg-muted text-muted-foreground" : membershipActive ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
                      {status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                    <a href={`tel:${member.mobile}`} className="hover:text-foreground">{member.mobile}</a>
                    <span>{member.gender === "men" ? "Men" : "Women"}{member.age ? ` · ${member.age} years` : ""}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden="true" /> Joined {formatIndianDate(member.joining_date)}</span>
                    {membership ? (
                      <span>{membership.plan_name} · ends {formatIndianDate(membership.end_date)}</span>
                    ) : (
                      <span>No membership period recorded</span>
                    )}
                    {membership && <span>{formatInr(membership.final_amount ?? membership.original_price - membership.discount)}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  <Button type="button" variant="outline" size="icon" aria-label={`Edit ${member.full_name}`} title="Edit member" onClick={() => openEditMember(member)}>
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                  {isOwner && (member.is_archived ? (
                    <Button type="button" variant="outline" size="icon" aria-label={`Restore ${member.full_name}`} title="Restore member" disabled={isSaving} onClick={() => void setArchived(member, false)}>
                      <ArchiveRestore className="size-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button type="button" variant="outline" size="icon" aria-label={`Archive ${member.full_name}`} title="Archive member" onClick={() => setArchiveTarget(member)}>
                      <Archive className="size-4" aria-hidden="true" />
                    </Button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MemberFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingMember(null);
        }}
        plans={data.plans ?? []}
        isOwner={isOwner}
        member={editingMember}
        isSaving={isSaving}
        onSubmit={saveMember}
      />

      <AlertDialog open={archiveTarget !== null} onOpenChange={(open) => { if (!open) setArchiveTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this member?</AlertDialogTitle>
            <AlertDialogDescription>
              {archiveTarget?.full_name} will leave the active member list. Their membership and payment history will remain saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={isSaving} onClick={confirmArchive}>{isSaving ? "Archiving…" : "Archive member"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <div className="py-1">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="fitness-display mt-1 text-3xl tabular-nums">{value}</p>
    </div>
  );
}