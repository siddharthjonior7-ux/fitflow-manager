# Stage 3 — Fees and Payments

## What will change

- Add a staff-only Fees page showing each membership period’s plan, amount due, amount paid, payment status, due date, and last payment date.
- Add searchable fee filters and a separate payment-history view with month/year filtering.
- Let staff record full or partial payments using Cash, UPI, Bank Transfer, or Other; collect an optional transaction reference and note, then require a clear confirmation before saving.
- Show collected totals from recorded payments and outstanding totals from real membership balances.
- Add the Fees link to the staff navigation and cover the partial-payment balance calculation with a focused test.

## Rules and assumptions

- Fees belong to each membership purchase, including prepaid multi-month plans; no extra monthly dues will be invented.
- Payment status remains independent of active/expired membership status. The existing database view supplies the established status and overdue grace period.
- The existing append-only payments table, unique transaction-reference constraint, and payment guard remain authoritative; no database schema change is planned.

## Technical approach

- Keep the page under the existing signed-in staff layout and use the browser Supabase client through shared React Query options.
- Use existing row-level access rules and database triggers for authorization, duplicate prevention, member/membership matching, and overpayment protection.
- Add unique page metadata and tests for concrete payment-balance values.