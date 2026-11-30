import { Link } from "@inertiajs/react";

import { KpiCard } from "@/components/dashboard/kpi-card";
import {
  DashboardHeader,
  SectionCard,
  StatStrip,
  StatusPill,
} from "@/components/dashboard/minimal-ui";
import { Button } from "@/components/ui/button";
import { getGreeting } from "./get-greeting";

// ------------------------------------------------------
// TYPES
// ------------------------------------------------------

type OrganizationStudent = {
  id: number;
  student_number: string;
  year_of_study: number;
  status: string;
  phone: string | null;
  user: {
    name: string;
    email: string;
  } | null;
  program: {
    name: string;
    department: {
      name: string;
    } | null;
  } | null;
};

type OrganizationSupervisor = {
  id: number;
  job_title: string | null;
  department: string | null;
  phone: string | null;
  status: string;
  user: {
    name: string;
    email: string;
  } | null;
};

type OrganizationPlacement = {
  id: number;
  start_date: string;
  end_date: string;
  status: string;
  description: string | null;

  student: OrganizationStudent | null;

  supervisor: {
    job_title: string | null;
    department: string | null;
    user: {
      name: string;
      email: string;
    } | null;
  } | null;

  logbooks: {
    id: number;
    log_date: string;
    activities: string;
    hours_worked: number | string;
    status: string;
  }[];
};

export type OrgAdminDashboardData = {
  organization: {
    id: number;
    name: string;
    industry: string | null;
    email: string;
    phone: string;
    address: string;
    status: string;
  } | null;

  supervisors: OrganizationSupervisor[];
  students: OrganizationStudent[];
  placements: OrganizationPlacement[];

  statistics: {
    totalSupervisors: number;
    totalPlacements: number;
    activePlacements: number;
    pendingPlacements: number;
    totalStudents: number;
    totalLogbooks: number;
    submittedLogbooks: number;
    approvedLogbooks: number;
    attendanceShifts: number;
    totalMilestones: number;
    completedMilestones: number;
  };

  recentPlacements: OrganizationPlacement[];
};

// ------------------------------------------------------
// ORGANIZATION ADMIN DASHBOARD
// ------------------------------------------------------

export function OrgAdminDashboard({
  name,
  dashboardData,
}: {
  userId: string;
  name: string;
  dashboardData: OrgAdminDashboardData;
}) {
  const greeting = getGreeting();
  const { organization, supervisors, students, placements, statistics, recentPlacements } =
    dashboardData;

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-UG", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader
        eyebrow={organization?.name ?? "Host Organization"}
        title={`${greeting}, ${name}`}
        actions={
          <>
            <Button asChild size="sm" className="h-9 rounded-lg text-xs font-medium">
              <Link href="/placements">View Placements</Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-9 rounded-lg text-xs font-medium"
            >
              <Link href="/students">View Students</Link>
            </Button>
          </>
        }
      />

      {organization && (
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-foreground">{organization.name}</p>
            <p className="text-xs text-muted-foreground">
              {organization.industry ?? "Industry not specified"} · {organization.email}
            </p>
          </div>
          <StatusPill status={organization.status} />
        </div>
      )}

      {/* PRIMARY KPIS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Assigned Students" value={statistics.totalStudents} />
        <KpiCard
          label="Active Placements"
          value={statistics.activePlacements}
          unit={`of ${statistics.totalPlacements}`}
        />
        <KpiCard label="Pending Logbooks" value={statistics.submittedLogbooks} />
        <KpiCard label="Field Supervisors" value={statistics.totalSupervisors} />
      </div>

      <StatStrip
        items={[
          { label: "Total Logbooks", value: statistics.totalLogbooks },
          { label: "Approved Logbooks", value: statistics.approvedLogbooks },
          { label: "Attendance Shifts", value: statistics.attendanceShifts },
          {
            label: "Milestones Completed",
            value: `${statistics.completedMilestones} / ${statistics.totalMilestones}`,
          },
        ]}
      />

      {/* ASSIGNED STUDENTS */}
      <SectionCard
        title="Assigned Students"
        description="Students undertaking attachment at your organization"
        action={
          <Button asChild size="sm" variant="ghost" className="h-8 text-xs font-medium">
            <Link href="/students">View all</Link>
          </Button>
        }
        contentClassName="p-0"
      >
        {students.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No students assigned yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Student No.</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Year</th>
                  <th className="px-5 py-3">Logbooks</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {students.map((student) => {
                  const activePlacement = placements.find(
                    (placement) =>
                      placement.student?.id === student.id && placement.status === "active",
                  );
                  const loggedDays = activePlacement?.logbooks.length ?? 0;

                  return (
                    <tr key={student.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-foreground">
                          {student.user?.name ?? "Unnamed Student"}
                        </p>
                        <p className="text-xs text-muted-foreground">{student.user?.email}</p>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                        {student.student_number}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {student.program?.name ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground tabular-nums">
                        Year {student.year_of_study}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground tabular-nums">{loggedDays}</td>
                      <td className="px-5 py-3">
                        <StatusPill status={student.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* ORGANIZATION SUPERVISORS */}
      <SectionCard
        title="Organization Supervisors"
        description="Supervisors registered under your organization"
        contentClassName="p-0"
      >
        {supervisors.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No supervisors registered yet.
          </p>
        ) : (
          <div className="divide-y divide-border/50">
            {supervisors.map((supervisor) => (
              <div
                key={supervisor.id}
                className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {supervisor.user?.name ?? "Unnamed Supervisor"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {supervisor.job_title ?? "Field Supervisor"}
                    {supervisor.department ? ` · ${supervisor.department}` : ""}
                    {supervisor.user?.email ? ` · ${supervisor.user.email}` : ""}
                  </p>
                </div>
                <StatusPill status={supervisor.status} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* RECENT PLACEMENTS */}
      <SectionCard
        title="Recent Placements"
        description="Latest student placement records"
        action={
          <Button asChild size="sm" variant="ghost" className="h-8 text-xs font-medium">
            <Link href="/placements">View all</Link>
          </Button>
        }
        contentClassName="p-0"
      >
        {recentPlacements.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No placement records available yet.
          </p>
        ) : (
          <div className="divide-y divide-border/50">
            {recentPlacements.map((placement) => (
              <div
                key={placement.id}
                className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-foreground">
                    {placement.student?.user?.name ?? "Student"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supervisor: {placement.supervisor?.user?.name ?? "Not assigned"} ·{" "}
                    <span className="tabular-nums">
                      {formatDate(placement.start_date)} – {formatDate(placement.end_date)}
                    </span>{" "}
                    · {placement.logbooks.length} logbooks
                  </p>
                </div>
                <StatusPill status={placement.status} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
