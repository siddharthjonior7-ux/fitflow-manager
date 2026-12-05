import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Dumbbell, LogOut } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

type StaffWorkspaceShellProps = {
  roles: Array<"owner" | "receptionist">;
  children: ReactNode;
};

export function StaffWorkspaceShell({ roles, children }: StaffWorkspaceShellProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOwner = roles.includes("owner");

  async function signOut() {
    setIsSigningOut(true);
    try {
      await queryClient.cancelQueries();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      queryClient.clear();
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      setIsSigningOut(false);
    }
  }

  const navClass = (active: boolean) =>
    `inline-flex min-h-10 items-center border-b-2 px-3 text-sm font-semibold transition-colors ${
      active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border bg-card/80">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/members" className="flex min-w-0 items-center gap-3" aria-label="MARVEL FITNESS members">
            <span className="flex size-10 shrink-0 items-center justify-center border border-primary/50 bg-primary/10 text-primary">
              <Dumbbell className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="fitness-display block truncate text-lg leading-none">MARVEL FITNESS</span>
              <span className="mt-1 block truncate text-[10px] font-semibold uppercase text-muted-foreground">Ratanpur · Kanpur</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden border-l border-border pl-4 text-xs font-semibold uppercase text-muted-foreground sm:block">
              {isOwner ? "Owner" : "Receptionist"}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void signOut()} disabled={isSigningOut}>
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">{isSigningOut ? "Signing out…" : "Sign out"}</span>
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8" aria-label="Gym workspace">
          <Link to="/members" className={navClass(location.pathname.startsWith("/members"))}>Members</Link>
          <Link to="/fees" className={navClass(location.pathname.startsWith("/fees"))}>Fees</Link>
          <Link to="/plans" className={navClass(location.pathname.startsWith("/plans"))}>Membership plans</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
    </div>
  );
}