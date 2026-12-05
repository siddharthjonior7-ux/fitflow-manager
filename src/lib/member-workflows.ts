import type { Database } from "@/integrations/supabase/types";

export type MemberGender = Database["public"]["Enums"]["member_gender"];
export type MembershipPlan = Database["public"]["Tables"]["membership_plans"]["Row"];

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const national = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}

export function getMembershipPrice(plan: MembershipPlan, gender: MemberGender): number {
  return gender === "men" ? plan.price_men : plan.price_women;
}

export function getEffectiveMonthlyPrice(plan: MembershipPlan, gender: MemberGender): number {
  return getMembershipPrice(plan, gender) / plan.duration_months;
}

export function getPlanSavings(
  plan: MembershipPlan,
  gender: MemberGender,
  oneMonthPlan: MembershipPlan,
): number {
  return Math.max(
    0,
    getMembershipPrice(oneMonthPlan, gender) * plan.duration_months - getMembershipPrice(plan, gender),
  );
}

export function calculateMembershipEndDate(startDate: string, durationMonths: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match || !match[1] || !match[2] || !match[3] || !Number.isInteger(durationMonths) || durationMonths < 1) {
    throw new RangeError("A valid start date and positive whole-month duration are required.");
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthOffset = monthIndex + durationMonths;
  const endYear = year + Math.floor(monthOffset / 12);
  const endMonthIndex = monthOffset % 12;
  const lastDay = new Date(Date.UTC(endYear, endMonthIndex + 1, 0)).getUTCDate();
  const anniversaryDay = Math.min(day, lastDay);
  const inclusiveEnd = new Date(Date.UTC(endYear, endMonthIndex, anniversaryDay - 1));

  return [
    inclusiveEnd.getUTCFullYear(),
    String(inclusiveEnd.getUTCMonth() + 1).padStart(2, "0"),
    String(inclusiveEnd.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function formatIndianDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match || !match[1] || !match[2] || !match[3]) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatInr(amount: number): string {
  return inrFormatter.format(amount);
}

export function getOutstandingBalance(finalAmount: number, amountPaid: number): number {
  return Math.max(0, Math.round((finalAmount - amountPaid) * 100) / 100);
}

export function todayInKolkata(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = new Map(parts.map(({ type, value }) => [type, value]));
  const year = values.get("year");
  const month = values.get("month");
  const day = values.get("day");
  if (!year || !month || !day) throw new Error("Could not read the current Kolkata date.");
  return `${year}-${month}-${day}`;
}

export function isMembershipActive(endDate: string, today = todayInKolkata()): boolean {
  return endDate >= today;
}