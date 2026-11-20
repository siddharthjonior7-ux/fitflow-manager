import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Dumbbell, KeyRound, Mail, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Staff sign in | MARVEL FITNESS" },
      { name: "description", content: "Secure staff access for MARVEL FITNESS in Ratanpur, Kanpur." },
      { property: "og:title", content: "Staff sign in | MARVEL FITNESS" },
      { property: "og:description", content: "Secure staff access for MARVEL FITNESS in Ratanpur, Kanpur." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffAccessPage,
});

type SignInMethod = "email" | "phone";
type PageMode = "signin" | "signup";

function StaffAccessPage() {
  const [method, setMethod] = useState<SignInMethod>("email");
  const [mode, setMode] = useState<PageMode>("signin");
  const [phoneStep, setPhoneStep] = useState<"number" | "code">("number");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const normalizedPhone = phone.replace(/\D/g, "").slice(-10);
        if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
          toast.error("Enter a valid 10-digit Indian mobile number.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: name.trim(), phone: `+91${normalizedPhone}` },
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Account created. Gym access will be available after the owner assigns your staff role.");
        } else {
          toast.success("Check your email to confirm your staff account. The owner must assign your role before gym access.");
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) throw new Error("Sign-in succeeded but no active session was found.");
      const { data: roleRows, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (roleError) throw roleError;
      if (!roleRows?.length) {
        await supabase.auth.signOut();
        toast.error("Your account is not yet approved for gym access. Ask the owner to assign your staff role.");
        return;
      }
      toast.success("You’re signed in. The gym workspace is being prepared.");
    } catch (error) {
      toast.error(messageFor(error, "We couldn’t complete sign-in."));
    } finally {
      setBusy(false);
    }
  }

  async function sendPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPhone = phone.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: `+91${normalizedPhone}` });
      if (error) throw error;
      setPhoneStep("code");
      toast.success("Code sent. Check the SMS to continue.");
    } catch (error) {
      toast.error(messageFor(error, "Phone sign-in isn’t set up yet. SMS provider settings may be required."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPhone = phone.replace(/\D/g, "").slice(-10);
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: `+91${normalizedPhone}`, token: otp.trim(), type: "sms" });
      if (error) throw error;
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) throw new Error("Verification succeeded but no active session was found.");
      const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", userId);
      if (roleError) throw roleError;
      if (!roles?.length) {
        await supabase.auth.signOut();
        toast.error("Your account is not yet approved for gym access. Ask the owner to assign your staff role.");
        return;
      }
      toast.success("Phone verified. You’re signed in.");
    } catch (error) {
      toast.error(messageFor(error, "We couldn’t verify that code."));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(error.message);
    else toast.success("You’ve signed out.");
  }

  return (
    <main className="relative flex min-h-svh overflow-hidden bg-background">
      <div aria-hidden="true" className="fitness-grid pointer-events-none absolute inset-x-0 top-0 h-[68%] opacity-35" />
      <div aria-hidden="true" className="pointer-events-none absolute right-[-5rem] top-16 hidden select-none font-display text-[27rem] font-bold leading-none text-foreground/[0.025] lg:block">
        MF
      </div>

      <section className="relative z-10 mx-auto grid min-h-svh w-full max-w-7xl items-center gap-12 px-5 py-10 sm:px-10 lg:grid-cols-[1fr_410px] lg:gap-20 lg:px-16">
        <div className="fitness-entrance flex flex-col justify-between self-stretch lg:py-8">
          <a href="https://instagram.com/marvelfitnesratanpur" target="_blank" rel="noreferrer" className="flex w-fit items-center gap-3" aria-label="MARVEL FITNESS on Instagram">
            <span className="flex size-11 items-center justify-center border border-primary/50 bg-primary/10 text-primary">
              <Dumbbell className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="fitness-display block text-lg leading-none tracking-[0.04em]">MARVEL FITNESS</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Ratanpur · Kanpur</span>
            </span>
          </a>

          <div className="max-w-2xl py-14 lg:py-0">
            <div className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="h-px w-8 bg-primary" />
              Gym operations
            </div>
            <h1 className="fitness-display max-w-[10ch] text-[4.25rem] leading-[0.88] sm:text-[6rem] lg:text-[7.5rem]">
              Built for the <span className="text-primary">work.</span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
              One clear place for the people, memberships, and payments that keep your gym moving.
            </p>
          </div>

          <div className="hidden items-center gap-3 border-t border-border pt-5 text-xs text-muted-foreground lg:flex">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <span>Private staff access</span>
            <span className="mx-1 size-1 rounded-full bg-border" />
            <span>Ratanpur, Kanpur · 208020</span>
          </div>
        </div>

        <div className="fitness-entrance w-full max-w-md justify-self-center lg:justify-self-end" style={{ animationDelay: "100ms" }}>
          <div className="mb-7 lg:hidden">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Staff portal</p>
          </div>
          <div className="border border-border bg-card/90 p-5 shadow-2xl shadow-background/60 backdrop-blur sm:p-8">
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Welcome to your gym</p>
              <h2 className="fitness-display mt-2 text-3xl">{mode === "signup" ? "Create staff access" : "Staff sign in"}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {mode === "signup" ? "Create an account. Gym access is granted by the owner." : "Sign in to manage your MARVEL FITNESS account."}
              </p>
            </div>

            <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label="Sign-in method">
              <button type="button" role="tab" aria-selected={method === "email"} onClick={() => { setMethod("email"); setPhoneStep("number"); }} className={`flex min-h-11 items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors ${method === "email" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                <Mail className="size-4" aria-hidden="true" /> Email
              </button>
              <button type="button" role="tab" aria-selected={method === "phone"} onClick={() => { setMethod("phone"); setMode("signin"); }} className={`flex min-h-11 items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors ${method === "phone" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                <MessageCircle className="size-4" aria-hidden="true" /> Mobile code
              </button>
            </div>

            {method === "email" ? (
              <form onSubmit={submitEmail} className="space-y-4 pt-6">
                {mode === "signup" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="staff-name">Full name</Label>
                      <Input id="staff-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} placeholder="Your name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="staff-phone">Mobile number</Label>
                      <div className="flex h-10 items-center border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                        <span className="border-r border-input px-3 text-sm text-muted-foreground">+91</span>
                        <input id="staff-phone" className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} required placeholder="10-digit mobile" aria-label="10-digit Indian mobile number" />
                      </div>
                    </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label htmlFor="staff-email">Email address</Label>
                  <Input id="staff-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@example.com" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-password">Password</Label>
                  <Input id="staff-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} placeholder="At least 6 characters" />
                </div>
                {mode === "signin" && (
                  <a className="inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground" href="/reset-password">
                    <KeyRound className="size-4" aria-hidden="true" /> Forgot password?
                  </a>
                )}
                <Button type="submit" className="h-11 w-full font-semibold" disabled={busy}>
                  {busy ? "Please wait…" : mode === "signup" ? "Create staff account" : "Sign in"}
                  {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
                </Button>
                <p className="text-center text-xs leading-5 text-muted-foreground">
                  {mode === "signup" ? "Email confirmation may be required. New accounts cannot access gym records until the owner assigns a role." : "Authorized staff only. Your account must have an owner or receptionist role."}
                </p>
                <div className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
                  {mode === "signup" ? "Already have an account?" : "Need a staff account?"}{" "}
                  <button type="button" onClick={() => setMode(mode === "signup" ? "signin" : "signup")} className="font-semibold text-foreground underline decoration-primary underline-offset-4 hover:text-primary">
                    {mode === "signup" ? "Sign in" : "Register"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={phoneStep === "number" ? sendPhoneCode : verifyPhoneCode} className="space-y-5 pt-6">
                <div className="space-y-2">
                  <Label htmlFor="phone-number">Indian mobile number</Label>
                  <div className="flex h-10 items-center border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                    <span className="border-r border-input px-3 text-sm text-muted-foreground">+91</span>
                    <input id="phone-number" className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(event) => { setPhone(event.target.value.replace(/\D/g, "").slice(0, 10)); setPhoneStep("number"); }} required placeholder="10-digit mobile" aria-label="10-digit Indian mobile number" />
                  </div>
                </div>
                {phoneStep === "code" && (
                  <div className="space-y-2">
                    <Label htmlFor="phone-code">6-digit code</Label>
                    <Input id="phone-code" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} required placeholder="Enter SMS code" />
                  </div>
                )}
                <Button type="submit" className="h-11 w-full font-semibold" disabled={busy}>
                  {busy ? "Please wait…" : phoneStep === "number" ? "Send sign-in code" : "Verify and sign in"}
                  {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
                </Button>
                <p className="text-xs leading-5 text-muted-foreground">
                  Sign-in codes work only after mobile login and an SMS provider are enabled for the gym account. Phone access must also be assigned an owner or receptionist role.
                </p>
                {phoneStep === "code" && <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => { setPhoneStep("number"); setOtp(""); }}>Use a different number</Button>}
              </form>
            )}
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground lg:justify-end">
            <UserRound className="size-3.5" aria-hidden="true" /> Staff accounts only
          </div>
          <div className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground lg:justify-end">
            <a href="https://instagram.com/marvelfitnesratanpur" target="_blank" rel="noreferrer" className="transition-colors hover:text-foreground">@marvelfitnesratanpur</a>
            <span className="size-1 rounded-full bg-border" />
            <span>India · ₹</span>
          </div>
          <div className="sr-only"><button type="button" onClick={signOut}>Sign out</button></div>
        </div>
      </section>
    </main>
  );
}

function messageFor(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") return error.message;
  return fallback;
}