import { Link } from "@inertiajs/react";
import { Building2, CircleCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { DashboardHeader, SectionCard, StatusPill } from "@/components/dashboard/minimal-ui";
import { Button } from "@/components/ui/button";

type SystemAdminDashboardData = {
  statistics: {
    totalUniversities: number;
    activeUniversities: number;
    totalUniversityAdmins: number;
    totalDepartments: number;
  };
  recentUniversities: {
    id: number;
    name: string;
    code: string;
    country: string;
    status: string;
    departments_count: number;
    admins_count: number;
  }[];
};

type SystemAdminDashboardProps = {
  name: string;
  dashboardData: SystemAdminDashboardData;
};

export function SystemAdminDashboard({ name, dashboardData }: SystemAdminDashboardProps) {
  const { statistics, recentUniversities } = dashboardData;

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader eyebrow="System Administration" title={`Welcome back, ${name}`} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="University Workspaces" value={statistics.totalUniversities} />
        <KpiCard label="Active Workspaces" value={statistics.activeUniversities} />
        <KpiCard label="University Admins" value={statistics.totalUniversityAdmins} />
        <KpiCard label="Departments" value={statistics.totalDepartments} />
      </div>

      <SectionCard
        title="University Workspaces"
        description="Each university has its own academic data and University Admin accounts."
        action={
          <Button asChild size="sm">
            <Link href="/universities">
              <Building2 className="size-4" />
              Manage workspaces
            </Link>
          </Button>
        }
      >
        {recentUniversities.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentUniversities.map((university) => (
              <div key={university.id} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <GraduationCap className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{university.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {university.code} · {university.country}
                      </p>
                    </div>
                  </div>
                  <StatusPill status={university.status} />
                </div>
                <div className="flex gap-5 border-t pt-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5" />
                    {university.admins_count} admins
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CircleCheck className="size-3.5" />
                    {university.departments_count} departments
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <Building2 className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-medium">No workspaces provisioned</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a university workspace to get started.
            </p>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export type { SystemAdminDashboardData };
