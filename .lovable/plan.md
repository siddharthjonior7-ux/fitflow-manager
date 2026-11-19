# Stage 1 — Secure foundations for MARVEL FITNESS

## Goal
Create the persistent data and staff sign-in foundation for the gym, using the project's already connected external Supabase service. Do not build member-management screens or claim unconfigured messaging works in this stage.

## What Stage 1 includes
- Create the staff profiles and separate `owner` / `receptionist` roles, plus the core gym tables: members, membership plans, memberships, payments, renewal history, notification preferences, WhatsApp message logs, and gym settings.
- Apply row-level security and explicit table grants throughout. Staff must be signed in and assigned a role; owner-only actions protect pricing changes, staff administration, settings, and financial summaries. Receptionists can manage member details and payment records, and read the plan prices needed to register memberships, but cannot edit pricing or access owner reports or staff settings.
- Protect payment history from edits or deletion, archive members rather than deleting them, preserve each membership's original price/discount/final amount, and keep membership and payment statuses independent.
- Add database safeguards for unique `MF-0001`-style member IDs, required Indian mobile numbers, duplicate payments, and consistent amount calculations. Seed the four approved men's and women's plan prices once in the database.
- Add email/password sign-in and registration with password reset. Profile records store staff name and phone, while roles remain separate. New accounts receive no role automatically; the owner's role is assigned only to the explicitly designated email, never the first person to sign up.
- Include the mobile OTP sign-in path only to the extent supported by the connected service's configuration; clearly identify any SMS setup still required instead of presenting an unconfigured path as working.
- Restrict the existing exposed `rls_auto_enable()` function's API execution access while preserving the database's internal use.

## Not included yet
Member/pricing screens, payments interface, reports, reminder automation, WhatsApp Cloud API, and the final 12-scenario test pass remain in their later stages. No WhatsApp or SMS credentials have been provided.

## Technical approach
- Keep schema changes in one reviewed Supabase migration. For every public table, grant only the required roles, enable RLS, then add role-aware policies. Use a non-recursive security-definer `has_role` helper and never store roles in profile or editable user metadata.
- Create auth profiles from the verified staff sign-up flow; use a protected, explicit-email owner setup rather than first-signup bootstrap. Confirm the owner's exact sign-in email before applying that setup.
- Keep password reset on a public recovery page. Keep sensitive writes and owner-only summaries behind authenticated, role-checked server-side operations; never expose service credentials in the browser.
- Validate database policies, seeded prices, and sign-in/reset flow before pausing at the end of Stage 1.

## Later stages
2. Membership plans, pricing, and member management.
3. Fee and payment management.
4. Dashboard, renewals, and reports.
5. Manual WhatsApp click-to-chat, then the credential-dependent Cloud API structure.
6. Test all 12 scenarios in the specification.