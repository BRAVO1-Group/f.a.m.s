import { KpiCard } from "@/components/dashboard/kpi-card";
import {
  DashboardHeader,
  SectionCard,
  StatStrip,
  StatusPill,
} from "@/components/dashboard/minimal-ui";

type SystemAdminDashboardData = {
  statistics: {
    totalUsers: number;
    totalUniversities: number;
    totalDepartments: number;
    totalOrganizations: number;
    totalStudents: number;
    totalSupervisors: number;
    totalPlacements: number;
    activePlacements: number;
    pendingPlacements: number;
    totalLogbooks: number;
    submittedLogbooks: number;
    approvedLogbooks: number;
  };

  recentUsers: {
    id: number;
    name: string;
    email: string;
    roles: {
      id: number;
      name: string;
      slug: string;
    }[];
  }[];

  recentPlacements: {
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    student: {
      user: {
        name: string;
      } | null;
    } | null;
    organization: {
      name: string;
    } | null;
    supervisor: {
      user: {
        name: string;
      } | null;
    } | null;
  }[];

  recentLogbooks: {
    id: number;
    log_date: string;
    activities: string;
    hours_worked: number | string;
    status: string;
    placement: {
      student: {
        user: {
          name: string;
        } | null;
      } | null;
      organization: {
        name: string;
      } | null;
    } | null;
  }[];
};

type SystemAdminDashboardProps = {
  name: string;
  dashboardData: SystemAdminDashboardData;
};

export function SystemAdminDashboard({ name, dashboardData }: SystemAdminDashboardProps) {
  const { statistics, recentUsers, recentPlacements, recentLogbooks } = dashboardData;

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-UG", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader
        eyebrow="System Administration"
        title={`Welcome back, ${name}`}
      />

      {/* PRIMARY KPIS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Users" value={statistics.totalUsers.toLocaleString()} />
        <KpiCard
          label="Active Placements"
          value={statistics.activePlacements.toLocaleString()}
          unit={`of ${statistics.totalPlacements}`}
        />
        <KpiCard
          label="Submitted Logbooks"
          value={statistics.submittedLogbooks.toLocaleString()}
          unit={`of ${statistics.totalLogbooks}`}
        />
        <KpiCard label="Organizations" value={statistics.totalOrganizations.toLocaleString()} />
      </div>

      <StatStrip
        items={[
          { label: "Universities", value: statistics.totalUniversities.toLocaleString() },
          { label: "Departments", value: statistics.totalDepartments.toLocaleString() },
          { label: "Pending Placements", value: statistics.pendingPlacements.toLocaleString() },
          { label: "Approved Logbooks", value: statistics.approvedLogbooks.toLocaleString() },
        ]}
      />

      {/* RECENT USERS */}
      <SectionCard
        title="Recently Registered Users"
        description="Latest users registered in the system"
        contentClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {recentUsers.length > 0 ? (
                recentUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="px-5 py-3 font-medium text-foreground">{user.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{user.email}</td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {user.roles.map((r) => r.name).join(", ") || "—"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-muted-foreground">
                    No registered users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* RECENT PLACEMENTS */}
      <SectionCard
        title="Recent Placements"
        description="Latest student placements across the system"
        contentClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Supervisor</th>
                <th className="px-5 py-3">Start Date</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {recentPlacements.length > 0 ? (
                recentPlacements.map((placement) => (
                  <tr key={placement.id}>
                    <td className="px-5 py-3 font-medium text-foreground">
                      {placement.student?.user?.name ?? "N/A"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {placement.organization?.name ?? "N/A"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {placement.supervisor?.user?.name ?? "Not assigned"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(placement.start_date)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={placement.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted-foreground">
                    No placements found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* RECENT LOGBOOKS */}
      <SectionCard
        title="Recent Logbook Submissions"
        description="Latest logbook activities recorded by students"
        contentClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Activity</th>
                <th className="px-5 py-3">Hours</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {recentLogbooks.length > 0 ? (
                recentLogbooks.map((logbook) => (
                  <tr key={logbook.id}>
                    <td className="px-5 py-3 font-medium text-foreground">
                      {logbook.placement?.student?.user?.name ?? "N/A"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {logbook.placement?.organization?.name ?? "N/A"}
                    </td>
                    <td className="max-w-xs truncate px-5 py-3 text-muted-foreground">
                      {logbook.activities}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums">
                      {logbook.hours_worked}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(logbook.log_date)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={logbook.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">
                    No logbook records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

export type { SystemAdminDashboardData };
