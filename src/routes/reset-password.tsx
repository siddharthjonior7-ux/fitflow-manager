import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Dumbbell, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | MARVEL FITNESS" },
      { name: "description", content: "Reset your MARVEL FITNESS staff account password." },
      { property: "og:title", content: "Reset password | MARVEL FITNESS" },
      { property: "og:description", content: "Reset your MARVEL FITNESS staff account password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const readRecovery = async () => {
      const { data, error } = await supabase.auth.getSession();
      const hasRecoveryType = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
      if (active) setRecoveryReady(!error && Boolean(data.session) && hasRecoveryType);
    };
    void readRecovery();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && active) setRecoveryReady(true);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("If that email has an account, a reset link is on its way.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t send a reset link.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setComplete(true);
      toast.success("Your password has been updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div aria-hidden="true" className="fitness-grid pointer-events-none absolute inset-x-0 top-0 h-[70%] opacity-35" />
      <section className="relative w-full max-w-md border border-border bg-card p-6 shadow-2xl shadow-background/60 sm:p-9">
        <Link to="/" className="mb-8 flex w-fit items-center gap-3">
          <span className="flex size-10 items-center justify-center border border-primary/50 bg-primary/10 text-primary"><Dumbbell className="size-5" aria-hidden="true" /></span>
          <span className="fitness-display text-lg">MARVEL FITNESS</span>
        </Link>
        {complete ? (
          <div className="space-y-5">
            <CheckCircle2 className="size-9 text-primary" aria-hidden="true" />
            <div>
              <h1 className="fitness-display text-3xl">Password updated</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Your staff account password is ready to use.</p>
            </div>
            <Button asChild className="w-full"><Link to="/">Return to sign in</Link></Button>
          </div>
        ) : recoveryReady ? (
          <form onSubmit={updatePassword} className="space-y-5">
            <div>
              <KeyRound className="mb-4 size-8 text-primary" aria-hidden="true" />
              <h1 className="fitness-display text-3xl">Choose a new password</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Use at least 6 characters for your new password.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Please wait…" : "Update password"}</Button>
          </form>
        ) : (
          <form onSubmit={requestReset} className="space-y-5">
            <div>
              <KeyRound className="mb-4 size-8 text-primary" aria-hidden="true" />
              <h1 className="fitness-display text-3xl">Reset your password</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Enter your staff account email and we’ll send a secure reset link.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email address</Label>
              <Input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Please wait…" : "Send reset link"}</Button>
          </form>
        )}
        <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to staff sign in</Link>
      </section>
    </main>
  );
}