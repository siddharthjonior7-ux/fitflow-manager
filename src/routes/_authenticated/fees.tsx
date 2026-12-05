import { useMemo, useRef, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Banknote, CalendarClock, CheckCircle2, CircleDollarSign, History, Search, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { feesQueryOptions, type PaymentRecord } from "@/lib/gym-queries";
import {
  formatIndianDate,
  formatInr,
  getOutstandingBalance,
  todayInKolkata,
} from "@/lib/member-workflows";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type PaymentStatus = "paid" | "pending" | "partial" | "overdue";
type FeeFilter = "all" | PaymentStatus;
type FeesTab = "fees" | "history";
type FeesSearch = {
  tab?: FeesTab;
  status?: FeeFilter;
  q?: string;
  month?: string;
  year?: string;
};
type PaymentMethod = Database["public"]["Enums"]["payment_method"];
type MembershipOverview = Database["public"]["Views"]["membership_overview"]["Row"];

type FeeRecord = {
  membershipId: string;
  memberId: string;
  memberCode: string;
  fullName: string;
  mobile: string;
  planName: string;
  finalAmount: number;
  amountPaid: number;
  amountDue: number;
  paymentStatus: PaymentStatus;
  membershipStatus: string;
  startDate: string;
  lastPaidAt: string | null;
  isArchived: boolean;
};

type PaymentMethodChoice = { value: PaymentMethod; label: string };

const paymentMethods: PaymentMethodChoice[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "other", label: "Other" },
];

const feeFilters: Array<{ value: FeeFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "partial", label: "Partially paid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

const monthChoices = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return value === "paid" || value === "pending" || value === "partial" || value === "overdue";
}

function isFeeFilter(value: unknown): value is FeeFilter {
  return value === "all" || isPaymentStatus(value);
}

function isPaymentMethod(value: string): value is PaymentMethod {
  return paymentMethods.some((method) => method.value === value);
}

function asFeeRecord(row: MembershipOverview): FeeRecord | null {
  if (!row.membership_id || !row.member_id) return null;

  const finalAmount = Number(row.final_amount ?? 0);
  const amountPaid = Number(row.amount_paid ?? 0);
  const amountDue = getOutstandingBalance(finalAmount, amountPaid);
  const paymentStatus = isPaymentStatus(row.payment_status)
    ? row.payment_status
    : amountDue === 0 ? "paid" : "pending";

  return {
    membershipId: row.membership_id,
    memberId: row.member_id,
    memberCode: row.member_code ?? "",
    fullName: row.full_name ?? "Member details unavailable",
    mobile: row.mobile ?? "",
    planName: row.plan_name ?? "Membership",
    finalAmount,
    amountPaid,
    amountDue,
    paymentStatus,
    membershipStatus: row.membership_status ?? "unknown",
    startDate: row.start_date ?? "",
    lastPaidAt: row.last_paid_at,
    isArchived: row.is_archived === true,
  };
}

function kolkataMonthKey(dateTime: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(dateTime));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return year && month ? `${year}-${month}` : "";
}

function formatKolkataDateTime(dateTime: string | null): string {
  if (!dateTime) return "—";
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export const Route = createFileRoute("/_authenticated/fees")({
  validateSearch: (search): FeesSearch => ({
    ...(search["tab"] === "fees" || search["tab"] === "history" ? { tab: search["tab"] } : {}),
    ...(isFeeFilter(search["status"]) ? { status: search["status"] } : {}),
    ...(typeof search["q"] === "string" ? { q: search["q"] } : {}),
    ...(typeof search["month"] === "string" && /^(0[1-9]|1[0-2])$/.test(search["month"])
      ? { month: search["month"] }
      : {}),
    ...(typeof search["year"] === "string" && /^\d{4}$/.test(search["year"])
      ? { year: search["year"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Fees and payments | MARVEL FITNESS" },
      { name: "description", content: "Track membership balances and record MARVEL FITNESS payments." },
      { property: "og:title", content: "Fees and payments | MARVEL FITNESS" },
      { property: "og:description", content: "Membership balances and recorded payments for MARVEL FITNESS staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(feesQueryOptions()),
  errorComponent: ({ error }) => (
    <div role="alert" className="border-y border-destructive/40 py-8 text-sm text-destructive">
      {error instanceof Error ? error.message : "Could not load fee records."}
    </div>
  ),
  notFoundComponent: () => <div className="border-y border-border py-8 text-sm text-muted-foreground">Fee records are unavailable.</div>,
  component: FeesPage,
});

function FeesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: "/_authenticated/fees" });
  const search = Route.useSearch();
  const { data } = useSuspenseQuery(feesQueryOptions());
  const [selectedFee, setSelectedFee] = useState<FeeRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [transactionRef, setTransactionRef] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveLock = useRef(false);

  const currentPeriod = todayInKolkata();
  const selectedTab = search.tab ?? "fees";
  const selectedFilter = search.status ?? "all";
  const searchText = search.q ?? "";
  const selectedMonth = search.month ?? currentPeriod.slice(5, 7);
  const selectedYear = search.year ?? currentPeriod.slice(0, 4);
  const selectedPeriod = `${selectedYear}-${selectedMonth}`;

  const feeRows = useMemo(
    () => data.memberships.map(asFeeRecord).filter((record): record is FeeRecord => record !== null),
    [data.memberships],
  );
  const feeByMembership = useMemo(
    () => new Map(feeRows.map((record) => [record.membershipId, record])),
    [feeRows],
  );
  const normalizedSearch = searchText.trim().toLowerCase();
  const visibleFees = feeRows.filter((record) => {
    const matchesStatus = selectedFilter === "all" || record.paymentStatus === selectedFilter;
    const matchesSearch =
      !normalizedSearch ||
      record.fullName.toLowerCase().includes(normalizedSearch) ||
      record.memberCode.toLowerCase().includes(normalizedSearch) ||
      record.mobile.includes(normalizedSearch);
    return matchesStatus && matchesSearch;
  });

  const periodPayments = useMemo(
    () => data.payments.filter((payment) => kolkataMonthKey(payment.paid_at) === selectedPeriod),
    [data.payments, selectedPeriod],
  );
  const visiblePayments = periodPayments.filter((payment) => {
    if (!normalizedSearch) return true;
    const fee = feeByMembership.get(payment.membership_id);
    return Boolean(
      fee && (
        fee.fullName.toLowerCase().includes(normalizedSearch) ||
        fee.memberCode.toLowerCase().includes(normalizedSearch) ||
        fee.mobile.includes(normalizedSearch)
      ),
    );
  });
  const outstandingTotal = feeRows.reduce((total, record) => total + record.amountDue, 0);
  const collectedTotal = periodPayments.reduce((total, payment) => total + payment.amount, 0);
  const unsettledCount = feeRows.filter((record) => record.amountDue > 0).length;
  const yearOptions = useMemo(() => {
    const years = new Set([currentPeriod.slice(0, 4)]);
    for (const payment of data.payments) {
      const year = kolkataMonthKey(payment.paid_at).slice(0, 4);
      if (year) years.add(year);
    }
    return [...years].sort((first, second) => Number(second) - Number(first));
  }, [currentPeriod, data.payments]);

  function changeSearch(patch: Partial<FeesSearch>) {
    void navigate({ search: (previous) => ({ ...previous, ...patch }) });
  }

  function openPaymentDialog(fee: FeeRecord) {
    setSelectedFee(fee);
    setPaymentAmount(fee.amountDue.toFixed(2));
    setPaymentMethod("cash");
    setTransactionRef("");
    setPaymentNotes("");
    setIdempotencyKey(crypto.randomUUID());
    setIsConfirming(false);
  }

  function closePaymentDialog() {
    if (isSaving) return;
    setSelectedFee(null);
    setIsConfirming(false);
  }

  function reviewPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFee) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter an amount greater than ₹0.");
      return;
    }
    if (amount > selectedFee.amountDue) {
      toast.error("The payment cannot exceed the remaining balance.");
      return;
    }
    setIsConfirming(true);
  }

  async function savePayment() {
    if (!selectedFee || saveLock.current || !idempotencyKey) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > selectedFee.amountDue) {
      toast.error("Check the payment amount against the remaining balance.");
      setIsConfirming(false);
      return;
    }

    saveLock.current = true;
    setIsSaving(true);
    try {
      const { error } = await supabase.from("payments").insert({
        membership_id: selectedFee.membershipId,
        member_id: selectedFee.memberId,
        amount,
        method: paymentMethod,
        transaction_ref: transactionRef.trim() || null,
        notes: paymentNotes.trim() || null,
        idempotency_key: idempotencyKey,
      });
      if (error) throw error;

      await queryClient.invalidateQueries({ queryKey: ["fees"] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setSelectedFee(null);
      setIsConfirming(false);
      toast.success("Payment recorded. The history is saved and cannot be changed.");
    } catch (error) {
      const message = error && typeof error === "object" && "code" in error && error.code === "23505"
        ? "This payment or transaction reference may already have been recorded."
        : error instanceof Error && error.message.toLowerCase().includes("exceeds outstanding balance")
          ? "The remaining balance changed. Refresh the fee list and try again."
          : error instanceof Error ? error.message : "Could not record this payment.";
      toast.error(message);
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  }

  const selectedMonthLabel = monthChoices.find((month) => month.value === selectedMonth)?.label ?? selectedMonth;

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Cash desk</p>
          <h1 className="fitness-display mt-1 text-4xl sm:text-5xl">Fees &amp; payments</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Outstanding balances and every payment received.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-y border-border py-4 sm:grid-cols-3">
        <Summary label="Outstanding balance" value={formatInr(outstandingTotal)} icon={<Wallet className="size-5" aria-hidden="true" />} />
        <Summary label={`Collected · ${selectedMonthLabel} ${selectedYear}`} value={formatInr(collectedTotal)} icon={<CircleDollarSign className="size-5" aria-hidden="true" />} />
        <Summary label="Memberships with a balance" value={String(unsettledCount)} icon={<CalendarClock className="size-5" aria-hidden="true" />} />
      </div>

      <Tabs value={selectedTab} onValueChange={(value) => changeSearch({ tab: value === "history" ? "history" : "fees" })}>
        <TabsList className="grid h-auto w-full grid-cols-2 sm:w-auto">
          <TabsTrigger value="fees" className="gap-2"><Wallet className="size-4" aria-hidden="true" /> Fee status</TabsTrigger>
          <TabsTrigger value="history" className="gap-2"><History className="size-4" aria-hidden="true" /> Payment history</TabsTrigger>
        </TabsList>

        <TabsContent value="fees" className="space-y-4">
          <div className="flex flex-col gap-3 border-b border-border pb-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter fees by payment status">
              {feeFilters.map((filter) => (
                <Button
                  key={filter.value}
                  type="button"
                  size="sm"
                  variant={selectedFilter === filter.value ? "default" : "outline"}
                  aria-pressed={selectedFilter === filter.value}
                  onClick={() => changeSearch({ status: filter.value })}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
            <SearchField value={searchText} onChange={(value) => changeSearch({ q: value })} />
          </div>

          {feeRows.length === 0 ? (
            <EmptyState title="No membership fees yet" detail="New membership periods will appear here with their recorded balance." />
          ) : visibleFees.length === 0 ? (
            <EmptyState title="No matching fees" detail="Try another status or search for a different member." />
          ) : (
            <div className="border-y border-border">
              <Table className="min-w-[960px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Member / membership</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead className="text-right">Amount due</TableHead>
                    <TableHead className="text-right">Amount paid</TableHead>
                    <TableHead>Payment status</TableHead>
                    <TableHead>Last payment</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleFees.map((fee) => (
                    <TableRow key={fee.membershipId}>
                      <TableCell>
                        <div className="min-w-40">
                          <p className="font-semibold">{fee.fullName}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{fee.memberCode} · {fee.mobile}</p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            <MembershipStatus status={fee.membershipStatus} />
                            {fee.isArchived && <Badge variant="secondary">Archived</Badge>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{fee.planName}</TableCell>
                      <TableCell>{formatIndianDate(fee.startDate)}</TableCell>
                      <TableCell className="text-right tabular-nums font-semibold">{formatInr(fee.amountDue)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatInr(fee.amountPaid)}</TableCell>
                      <TableCell><PaymentStatusBadge status={fee.paymentStatus} /></TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{formatKolkataDateTime(fee.lastPaidAt)}</TableCell>
                      <TableCell className="text-right">
                        {fee.amountDue > 0 ? (
                          <Button type="button" size="sm" onClick={() => openPaymentDialog(fee)}>
                            <Banknote className="size-4" aria-hidden="true" /> Record payment
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Settled</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="grid gap-3 border-b border-border pb-4 sm:grid-cols-[minmax(0,1fr)_170px_130px] sm:items-end">
            <SearchField value={searchText} onChange={(value) => changeSearch({ q: value })} />
            <div className="space-y-2">
              <Label htmlFor="payment-history-month">Month</Label>
              <Select value={selectedMonth} onValueChange={(value) => changeSearch({ month: value })}>
                <SelectTrigger id="payment-history-month"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {monthChoices.map((month) => <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-history-year">Year</Label>
              <Select value={selectedYear} onValueChange={(value) => changeSearch({ year: value })}>
                <SelectTrigger id="payment-history-year"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {yearOptions.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {visiblePayments.length === 0 ? (
            <EmptyState
              title={periodPayments.length === 0 ? `No payments in ${selectedMonthLabel} ${selectedYear}` : "No matching payments"}
              detail={periodPayments.length === 0 ? "Recorded payments will appear here by date and time." : "Try another member name, ID, or mobile number."}
            />
          ) : (
            <div className="border-y border-border">
              <Table className="min-w-[850px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date &amp; time</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference / note</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiblePayments.map((payment) => (
                    <PaymentHistoryRow key={payment.id} payment={payment} fee={feeByMembership.get(payment.membership_id) ?? null} />
                  ))}
                </TableBody>
              </Table>
              <p className="border-t border-border px-3 py-3 text-right text-sm font-semibold">
                {visiblePayments.length} {visiblePayments.length === 1 ? "payment" : "payments"} · {formatInr(visiblePayments.reduce((total, payment) => total + payment.amount, 0))}
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={selectedFee !== null} onOpenChange={(open) => { if (!open) closePaymentDialog(); }}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="fitness-display text-2xl">Record payment</DialogTitle>
            <DialogDescription>Save money received against this membership period.</DialogDescription>
          </DialogHeader>

          {selectedFee && (
            <>
              <div className="border border-border bg-muted/20 p-3">
                <p className="font-semibold">{selectedFee.fullName} <span className="font-normal text-muted-foreground">· {selectedFee.memberCode}</span></p>
                <p className="mt-1 text-sm text-muted-foreground">{selectedFee.planName} · Balance {formatInr(selectedFee.amountDue)}</p>
              </div>

              {!isConfirming ? (
                <form onSubmit={reviewPayment} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="payment-amount">Amount received (₹)</Label>
                      <Input
                        id="payment-amount"
                        type="number"
                        min="0.01"
                        max={selectedFee.amountDue}
                        step="0.01"
                        inputMode="decimal"
                        value={paymentAmount}
                        onChange={(event) => setPaymentAmount(event.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="payment-method">Payment method</Label>
                      <Select value={paymentMethod} onValueChange={(value) => { if (isPaymentMethod(value)) setPaymentMethod(value); }}>
                        <SelectTrigger id="payment-method"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((method) => <SelectItem key={method.value} value={method.value}>{method.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="payment-transaction-reference">Transaction ID <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input
                        id="payment-transaction-reference"
                        value={transactionRef}
                        onChange={(event) => setTransactionRef(event.target.value)}
                        maxLength={120}
                        placeholder="UPI or bank reference"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="payment-notes">Payment notes <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Textarea
                        id="payment-notes"
                        rows={2}
                        maxLength={500}
                        value={paymentNotes}
                        onChange={(event) => setPaymentNotes(event.target.value)}
                        placeholder="Add a short note"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={closePaymentDialog} disabled={isSaving}>Cancel</Button>
                    <Button type="submit"><CheckCircle2 className="size-4" aria-hidden="true" /> Review payment</Button>
                  </DialogFooter>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-3 border border-primary/40 bg-primary/5 p-4">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-muted-foreground">Amount received</span>
                      <span className="font-semibold tabular-nums">{formatInr(Number(paymentAmount))}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-muted-foreground">Method</span>
                      <span>{paymentMethods.find((method) => method.value === paymentMethod)?.label ?? "Other"}</span>
                    </div>
                    <p className="border-t border-border pt-3 text-xs leading-5 text-muted-foreground">Payment history cannot be changed or deleted after confirmation.</p>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsConfirming(false)} disabled={isSaving}>Back</Button>
                    <Button type="button" onClick={() => void savePayment()} disabled={isSaving}>
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      {isSaving ? "Saving…" : "Confirm payment"}
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Summary({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="flex size-10 shrink-0 items-center justify-center border border-border bg-muted/40 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
        <p className="fitness-display mt-1 truncate text-2xl tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative w-full lg:max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        aria-label="Search fee records"
        className="pl-9"
        placeholder="Search name, member ID, or mobile"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const config: Record<PaymentStatus, { label: string; className: string }> = {
    paid: { label: "Paid", className: "border-chart-2/40 bg-chart-2/10 text-chart-2" },
    pending: { label: "Pending", className: "border-destructive/40 bg-destructive/10 text-destructive" },
    partial: { label: "Partially paid", className: "border-chart-3/40 bg-chart-3/10 text-chart-3" },
    overdue: { label: "Overdue", className: "border-destructive bg-destructive text-destructive-foreground" },
  };
  const item = config[status];
  return <Badge variant="outline" className={item.className}>{item.label}</Badge>;
}

function MembershipStatus({ status }: { status: string }) {
  return (
    <span className="text-[11px] text-muted-foreground">
      {status === "active" ? "Active membership" : status === "expired" ? "Expired membership" : "Membership status unavailable"}
    </span>
  );
}

function PaymentHistoryRow({ payment, fee }: { payment: PaymentRecord; fee: FeeRecord | null }) {
  const methodLabel = paymentMethods.find((method) => method.value === payment.method)?.label ?? "Other";
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-xs">{formatKolkataDateTime(payment.paid_at)}</TableCell>
      <TableCell>
        <p className="font-semibold">{fee?.fullName ?? "Member unavailable"}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{fee?.memberCode ?? payment.member_id}</p>
      </TableCell>
      <TableCell>{fee?.planName ?? "—"}</TableCell>
      <TableCell>{methodLabel}</TableCell>
      <TableCell className="max-w-56">
        <p className="truncate text-xs">{payment.transaction_ref || "—"}</p>
        {payment.notes && <p className="mt-0.5 truncate text-xs text-muted-foreground">{payment.notes}</p>}
      </TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{formatInr(payment.amount)}</TableCell>
    </TableRow>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="border-y border-border py-14 text-center">
      <p className="fitness-display text-2xl">{title}</p>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{detail}</p>
    </div>
  );
}