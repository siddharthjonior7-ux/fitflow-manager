import { describe, expect, it } from "vitest";

import {
  calculateMembershipEndDate,
  getMembershipPrice,
  normalizeIndianMobile,
  type MembershipPlan,
} from "@/lib/member-workflows";

const oneMonthPlan: MembershipPlan = {
  id: "plan-one-month",
  name: "1 Month",
  duration_months: 1,
  price_men: 800,
  price_women: 600,
  is_active: true,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
};

describe("MARVEL FITNESS member workflows", () => {
  it("stores a valid 10-digit Indian mobile with the +91 prefix", () => {
    expect(normalizeIndianMobile("9876543210")).toBe("+919876543210");
  });

  it("rejects a mobile number that is not 10 digits", () => {
    expect(normalizeIndianMobile("987654321")).toBeNull();
  });

  it("uses the specified one-month men’s and women’s prices", () => {
    expect(getMembershipPrice(oneMonthPlan, "men")).toBe(800);
    expect(getMembershipPrice(oneMonthPlan, "women")).toBe(600);
  });

  it("keeps a one-month membership ending on the day before its anniversary", () => {
    expect(calculateMembershipEndDate("2026-01-31", 1)).toBe("2026-02-27");
  });
});