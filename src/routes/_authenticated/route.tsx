import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { StaffWorkspaceShell } from "@/components/staff/staff-workspace-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/" });

    const { data: roleRows, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    if (roleError || !roleRows?.length) {
      await supabase.auth.signOut();
      throw redirect({ to: "/" });
    }

    return { roles: roleRows.map((row) => row.role) };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { roles } = Route.useRouteContext();
  return (
    <StaffWorkspaceShell roles={roles}>
      <Outlet />
    </StaffWorkspaceShell>
  );
}