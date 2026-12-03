import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationDirectory = resolve(process.cwd(), "supabase/migrations");
const migrationSql = readdirSync(migrationDirectory)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(resolve(migrationDirectory, file), "utf8"))
  .join("\n");

describe("MARVEL FITNESS database foundation", () => {
  it("seeds the 1-month plan at ₹800 for men and ₹600 for women", () => {
    expect(migrationSql).toContain("('1 Month',1,800,600)");
  });

  it("seeds the 3-month plan at ₹2,250 for men and ₹1,800 for women", () => {
    expect(migrationSql).toContain("('3 Months',3,2250,1800)");
  });

  it("seeds the 6-month plan at ₹4,000 for men and ₹3,500 for women", () => {
    expect(migrationSql).toContain("('6 Months',6,4000,3500)");
  });

  it("seeds the 12-month plan at ₹6,000 for men and ₹5,500 for women", () => {
    expect(migrationSql).toContain("('12 Months',12,6000,5500)");
  });

  it("keeps staff roles separate from profiles and never assigns owner on signup", () => {
    const profileStart = migrationSql.indexOf("CREATE TABLE public.profiles (");
    const profileEnd = migrationSql.indexOf("\n);", profileStart);
    const profileDefinition = migrationSql.slice(profileStart, profileEnd);
    expect(profileDefinition).not.toMatch(/\brole\b/i);
    expect(migrationSql).toContain("CREATE TABLE public.user_roles (");
    expect(migrationSql).toContain("INSERT INTO public.profiles (id, full_name, phone, email)");
    expect(migrationSql).toContain("CREATE OR REPLACE FUNCTION public.assign_owner_by_email(_email text)");
  });

  it("allows staff to read prices but reserves price changes for the owner", () => {
    expect(migrationSql).toContain('CREATE POLICY "Staff read plans" ON public.membership_plans');
    expect(migrationSql).toContain('CREATE POLICY "Owner edits plans" ON public.membership_plans');
    expect(migrationSql).toContain("private.has_role(auth.uid(),'owner')");
  });

  it("requires a 10-digit Indian mobile number stored with +91", () => {
    expect(migrationSql).toContain("CHECK (mobile ~ '^\\+91[6-9][0-9]{9}$')");
  });

  it("reserves member archiving for the owner role", () => {
    expect(migrationSql).toContain("Only the owner can archive members");
    expect(migrationSql).toContain("NOT public.has_role(auth.uid(),'owner')");
  });

  it("keeps payment records append-only and prevents repeated submissions", () => {
    expect(migrationSql).toContain("idempotency_key uuid NOT NULL UNIQUE");
    expect(migrationSql).toContain("CREATE TRIGGER payments_guard_mod BEFORE UPDATE OR DELETE ON public.payments");
  });

  it("enables row-level protection on every gym data table", () => {
    const tableNames = [
      "profiles",
      "user_roles",
      "gym_settings",
      "membership_plans",
      "members",
      "memberships",
      "payments",
      "renewal_history",
      "notification_preferences",
      "whatsapp_message_logs",
    ];

    for (const tableName of tableNames) {
      const createIndex = migrationSql.indexOf(`CREATE TABLE public.${tableName} (`);
      const grantIndex = migrationSql.indexOf(`GRANT `, createIndex);
      const rlsIndex = migrationSql.indexOf(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`, createIndex);
      expect(createIndex, `${tableName} table is created`).toBeGreaterThanOrEqual(0);
      expect(grantIndex, `${tableName} has explicit grants`).toBeGreaterThan(createIndex);
      expect(rlsIndex, `${tableName} has row-level security enabled after its grants`).toBeGreaterThan(grantIndex);
    }
  });
});