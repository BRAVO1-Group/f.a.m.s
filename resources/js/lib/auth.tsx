/**
 * PROTOTYPE / DEMO MODE — auth.tsx
 * All auth hooks return mock data from the demo session stored in sessionStorage.
 * No Supabase calls are made.
 */
import { useState, useEffect } from "react";
import {
  DEMO_USERS,
  DEFAULT_ROLE_PERMISSIONS,
  getStoredRBAC,
  type MockUser,
} from "@/lib/mock-data";

export type AppRole =
  "student" | "supervisor" | "university_supervisor" | "org_admin" | "uni_admin" | "system_admin";

export const ROLE_LABELS: Record<AppRole, string> = {
  student: "Student",
  supervisor: "Host Field Supervisor",
  university_supervisor: "University Supervisor",
  org_admin: "Legacy Org Admin (Review)",
  uni_admin: "University Admin",
  system_admin: "System Administrator",
};

export const ROLE_TIERS: Record<
  AppRole,
  {
    tier: number;
    level: string;
    description: string;
    color: string;
  }
> = {
  student: {
    tier: 1,
    level: "Tier 1: Student Intern",
    description: "Daily logbook drafting, GPS attendance punch, milestone self-tracking",
    color: "border-border bg-muted text-foreground",
  },
  supervisor: {
    tier: 2,
    level: "Tier 2: Host Field Supervisor",
    description:
      "University-provisioned access for assigned students, daily log sign-offs, and feedback",
    color: "border-border bg-muted text-foreground",
  },
  university_supervisor: {
    tier: 3,
    level: "Tier 3: University Supervisor",
    description: "Reviews and grades only students assigned to the university supervisor",
    color: "border-border bg-muted text-foreground",
  },
  org_admin: {
    tier: 3,
    level: "Legacy account: organization affiliation review required",
    description:
      "Deprecated role retained only for accounts without an organization affiliation awaiting manual review.",
    color: "border-border bg-muted text-foreground",
  },
  uni_admin: {
    tier: 4,
    level: "Tier 4: University Dean & Institutional Admin",
    description:
      "Supervisor creation, student-supervisor assignments, accreditation dossier, and cohort compliance",
    color: "border-border bg-muted text-foreground",
  },
  system_admin: {
    tier: 5,
    level: "Platform Super Administrator",
    description:
      "Creates, updates, and suspends university workspaces without handling their student records",
    color: "border-border bg-muted text-foreground",
  },
};

export function hasPermission(role: AppRole, permissionId: string): boolean {
  const rbac = getStoredRBAC();
  const perms = rbac[role] || DEFAULT_ROLE_PERMISSIONS[role] || [];
  return perms.includes(permissionId);
}

export function usePermissions(role: AppRole) {
  const [permissions, setPermissions] = useState<string[]>(() => {
    const rbac = getStoredRBAC();
    return rbac[role] || DEFAULT_ROLE_PERMISSIONS[role] || [];
  });

  useEffect(() => {
    const handler = () => {
      const rbac = getStoredRBAC();
      setPermissions(rbac[role] || DEFAULT_ROLE_PERMISSIONS[role] || []);
    };
    window.addEventListener("internflow-rbac-change", handler);
    return () => window.removeEventListener("internflow-rbac-change", handler);
  }, [role]);

  return permissions;
}

const SESSION_KEY = "demo_user_id";

export function getDemoUser(): MockUser {
  try {
    if (typeof window !== "undefined") {
      const id = sessionStorage.getItem(SESSION_KEY);
      if (id) {
        const found = DEMO_USERS.find((u) => u.id === id);
        if (found) return found;
      }

      const search = window.location.search;
      if (search) {
        const params = new URLSearchParams(search);
        const user = params.get("user");
        const role = params.get("role");
        if (user) {
          const match = DEMO_USERS.find((u) => u.id === user);
          if (match) {
            sessionStorage.setItem(SESSION_KEY, match.id);
            return match;
          }
        }
        if (role) {
          const normalized = role.toLowerCase().replace("-", "_");
          const match =
            DEMO_USERS.find((u) => u.role === normalized) ||
            DEMO_USERS.find((u) => u.roles?.includes(normalized as AppRole));
          if (match) {
            sessionStorage.setItem(SESSION_KEY, match.id);
            return match;
          }
        }
      }
    }
  } catch (e) {
    // sessionStorage might be restricted
  }
  // Default to Alice Wanjiku (Student) so a demo session is always active
  return DEMO_USERS[0]!;
}

export function setDemoUser(id: string) {
  sessionStorage.setItem(SESSION_KEY, id);
}

export function clearDemoUser() {
  sessionStorage.removeItem(SESSION_KEY);
}

// ── Drop-in replacement hooks ────────────────────────────────────────────────

export function useSession() {
  const [user, setUser] = useState<MockUser | null>(getDemoUser);
  const [loading] = useState(false);

  // listen for storage events so navigation works
  useEffect(() => {
    const handler = () => setUser(getDemoUser());
    window.addEventListener("demo-auth-change", handler);
    return () => window.removeEventListener("demo-auth-change", handler);
  }, []);

  return { user, loading };
}

export function useProfile(userId: string | undefined) {
  const user = DEMO_USERS.find((u) => u.id === userId);
  return {
    data: user
      ? {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          phone: user.phone,
          institution: user.institution,
          course: user.course,
          student_number: user.student_number,
        }
      : null,
    isLoading: false,
  };
}

export function useRoles(userId: string | undefined) {
  const user = DEMO_USERS.find((u) => u.id === userId);
  return { data: user?.roles ?? [], isLoading: false };
}

export function primaryRole(roles: AppRole[] | undefined): AppRole {
  if (!roles || roles.length === 0) return "student";
  const order: AppRole[] = [
    "system_admin",
    "uni_admin",
    "org_admin",
    "university_supervisor",
    "supervisor",
    "student",
  ];
  return order.find((r) => roles.includes(r)) ?? "student";
}

export function useSignOut() {
  return () => {
    clearDemoUser();
    window.dispatchEvent(new Event("demo-auth-change"));
    window.location.href = "/auth";
  };
}
