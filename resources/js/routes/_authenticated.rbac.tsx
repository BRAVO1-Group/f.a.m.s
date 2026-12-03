// Temporary TanStack route binding. When the Laravel backend is added this file is
// replaced by a route in routes/web.php rendering the page via Inertia.
import { createFileRoute, redirect } from "@tanstack/react-router";
import { getDemoUser, primaryRole } from "@/lib/auth";
import RbacPage from "@/pages/admin/rbac";

export const Route = createFileRoute("/_authenticated/rbac")({
  ssr: false,
  beforeLoad: () => {
    if (primaryRole(getDemoUser().roles) !== "system_admin") {
      throw redirect({ to: "/dashboard" });
    }
  },
  head: () => ({
    meta: [
      { title: "RBAC Control Matrix — InternTrack" },
      {
        name: "description",
        content: "System Admin access to role-based permissions and security clearances.",
      },
      { property: "og:title", content: "RBAC Control Matrix — InternTrack" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: RbacPage,
});
