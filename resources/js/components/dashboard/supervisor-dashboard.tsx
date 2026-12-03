import { useMemo } from "react";
import { Link } from "@inertiajs/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, BookOpen } from "lucide-react";

import { KpiCard } from "@/components/dashboard/kpi-card";
import {
  DashboardHeader,
  SectionCard,
  StatStrip,
  StatusPill,
} from "@/components/dashboard/minimal-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getGreeting } from "./get-greeting";
import {
  StudentPlacementJourney,
  type ConfirmedPlacement,
  type ProspectiveCompany,
  type SupervisorVerificationRequest,
} from "./student-placement-journey";
import { AuditTrailPanel } from "./audit-trail-panel";

// --------------------------------------------------
// TYPES RECEIVED FROM LARAVEL
// --------------------------------------------------

export type StudentLogbook = {
  id: number;
  log_date: string;
  activities: string;
  skills_learned: string | null;
  challenges: string | null;
  hours_worked: number | string;
  status: string;
};

export type StudentPlacement = {
  id: number;
  start_date: string;
  end_date: string;
  status: string;
  description: string | null;

  organization: {
    name: string;
  } | null;
  university: {
    name: string;
  } | null;

  supervisor: {
    job_title: string | null;
    department: string | null;

    user: {
      name: string;
      email: string;
    } | null;
  } | null;

  university_supervisor: {
    job_title: string | null;
    department: string | null;
    university: {
      name: string;
    } | null;
    user: {
      name: string;
      email: string;
    } | null;
  } | null;

  logbooks: StudentLogbook[];
};

export type StudentDashboardData = {
  student: {
    id: number;
    student_number: string | null;
    program: {
      department: {
        university: {
          name: string;
        } | null;
      } | null;
    } | null;
  } | null;
  prospectiveCompanies: ProspectiveCompany[];
  confirmedPlacement: ConfirmedPlacement | null;
  supervisorVerificationRequest: SupervisorVerificationRequest | null;
  activePlacement: StudentPlacement | null;

  placements: StudentPlacement[];

  statistics: {
    totalPlacements: number;
    activePlacements: number;
    totalLogbooks: number;
    submittedLogbooks: number;
    approvedLogbooks: number;
    totalHours: number | string;
    loggedDays: number;
    attendanceShifts: number;
    totalMilestones: number;
    completedMilestones: number;
  };

  recentLogbooks: StudentLogbook[];
};

// --------------------------------------------------
// STUDENT DASHBOARD
// --------------------------------------------------

type StudentDashboardProps = {
  name: string;
  dashboardData: StudentDashboardData;
};

export function StudentDashboard({ name, dashboardData }: StudentDashboardProps) {
  const greeting = getGreeting();

  const activePlacement = dashboardData.activePlacement;
  const organizationName = activePlacement?.organization?.name ?? "No active placement";
  const supervisor = activePlacement?.supervisor;
  const supervisorName = supervisor?.user?.name ?? "No supervisor assigned";
  const supervisorEmail = supervisor?.user?.email ?? "No supervisor email";
  const supervisorPosition = supervisor?.job_title ?? "Workplace Supervisor";
  const universitySupervisor = activePlacement?.university_supervisor;

  const allLogbooks = useMemo(
    () => dashboardData.placements.flatMap((placement) => placement.logbooks ?? []),
    [dashboardData.placements],
  );

  const recentLogbooks = dashboardData.recentLogbooks ?? [];

  const uniqueSkills = useMemo(
    () =>
      Array.from(
        new Set(
          allLogbooks
            .map((log) => log.skills_learned)
            .filter((skill): skill is string => Boolean(skill)),
        ),
      ),
    [allLogbooks],
  );

  const activityChartData = useMemo(() => {
    const grouped = new Map<string, { day: string; entries: number; hours: number }>();

    [...allLogbooks]
      .sort((a, b) => a.log_date.localeCompare(b.log_date))
      .forEach((log) => {
        const date = log.log_date.substring(0, 10);

        const existing = grouped.get(date) ?? {
          day: new Date(date).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          }),
          entries: 0,
          hours: 0,
        };

        existing.entries += 1;
        existing.hours += Number(log.hours_worked);

        grouped.set(date, existing);
      });

    return Array.from(grouped.values()).slice(-10);
  }, [allLogbooks]);

  const totalHours = Number(dashboardData.statistics.totalHours);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const firstName = name.split(" ")[0];

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader
        eyebrow="Student Attachment"
        title={`${greeting}, ${firstName}`}
        subtitle={
          activePlacement
            ? `${organizationName} · Active placement`
            : "You currently have no active placement"
        }
        actions={
          <>
            <Button asChild size="sm" className="h-9 rounded-lg text-xs font-medium">
              <Link href="/logbook">Add Logbook Entry</Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-9 rounded-lg text-xs font-medium"
            >
              <Link href="/logbook">View Logbook</Link>
            </Button>
          </>
        }
      />

      <StudentPlacementJourney
        studentId={dashboardData.student?.id ?? null}
        studentName={name}
        studentNumber={dashboardData.student?.student_number ?? null}
        universityName={dashboardData.student?.program?.department?.university?.name ?? null}
        prospectiveCompanies={dashboardData.prospectiveCompanies ?? []}
        confirmedPlacement={dashboardData.confirmedPlacement ?? null}
        supervisorVerificationRequest={dashboardData.supervisorVerificationRequest ?? null}
      />

      {/* PLACEMENT AND SUPERVISOR */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-border/60 bg-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">Host Organization</p>
            {activePlacement && <StatusPill status={activePlacement.status} />}
          </div>
          <p className="text-base font-semibold text-foreground">{organizationName}</p>
          {activePlacement && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatDate(activePlacement.start_date)} – {formatDate(activePlacement.end_date)}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border/60 bg-card p-5 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Workplace Supervisor</p>
          <p className="text-base font-semibold text-foreground">{supervisorName}</p>
          <p className="text-xs text-muted-foreground">{supervisorPosition}</p>
          <p className="text-xs text-muted-foreground break-all">{supervisorEmail}</p>
        </div>

        <div className="rounded-xl border border-border/60 bg-card p-5 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">University Supervisor</p>
          <p className="text-base font-semibold text-foreground">
            {universitySupervisor?.user?.name ?? "Not assigned"}
          </p>
          <p className="text-xs text-muted-foreground">
            {universitySupervisor?.job_title ?? universitySupervisor?.university?.name ?? ""}
          </p>
          {universitySupervisor?.user?.email && (
            <p className="text-xs text-muted-foreground break-all">
              {universitySupervisor.user.email}
            </p>
          )}
        </div>
      </div>

      {/* PRIMARY KPIS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Logged Days"
          value={dashboardData.statistics.loggedDays}
          unit="days"
        />
        <KpiCard
          label="Logged Hours"
          value={totalHours.toFixed(1)}
          unit="hrs"
        />
        <KpiCard
          label="Approved Entries"
          value={dashboardData.statistics.approvedLogbooks}
          unit={`of ${dashboardData.statistics.totalLogbooks}`}
        />
        <KpiCard
          label="Milestones"
          value={dashboardData.statistics.completedMilestones}
          unit={`of ${dashboardData.statistics.totalMilestones}`}
        />
      </div>

      <StatStrip
        items={[
          { label: "Skills Recorded", value: uniqueSkills.length },
          { label: "Attendance Shifts", value: dashboardData.statistics.attendanceShifts },
          { label: "Total Placements", value: dashboardData.statistics.totalPlacements },
          { label: "Active Placements", value: dashboardData.statistics.activePlacements },
        ]}
      />

      {/* ACTIVITY CHART */}
      <SectionCard
        title="Working Hours"
        description="Daily hours recorded in your logbook"
      >
        {activityChartData.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activityChartData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                <XAxis dataKey="day" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="hours"
                  name="Hours Worked"
                  fill="var(--primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            icon={BarChart3}
            title="No Working Hours Data Yet"
            description="Record daily logbook activities and hours worked to see your chart here."
            secondaryAction={
              <Button asChild size="sm" variant="outline" className="h-8 text-xs font-medium">
                <Link href="/logbook">Record First Entry</Link>
              </Button>
            }
          />
        )}
      </SectionCard>

      {/* RECENT LOGBOOK ENTRIES */}
      <SectionCard
        title="Recent Logbook Entries"
        description="Latest recorded attachment activities"
        action={
          <Button asChild size="sm" variant="ghost" className="h-8 text-xs font-medium">
            <Link href="/logbook">View all</Link>
          </Button>
        }
        contentClassName="p-0"
      >
        {recentLogbooks.length > 0 ? (
          <div className="divide-y divide-border/50">
            {recentLogbooks.map((log) => (
              <div key={log.id} className="flex flex-col gap-1.5 px-5 py-4">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <p className="text-sm font-medium text-foreground">{log.activities}</p>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {Number(log.hours_worked).toFixed(1)} hrs
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(log.log_date)}
                    </span>
                    <StatusPill status={log.status} />
                  </div>
                </div>
                {log.skills_learned && (
                  <p className="text-xs text-muted-foreground">
                    Skills: {log.skills_learned}
                  </p>
                )}
                {log.challenges && (
                  <p className="text-xs text-muted-foreground">
                    Challenges: {log.challenges}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              icon={BookOpen}
              title="No Logbook Entries Yet"
              description="Start documenting your daily tasks and skills so your Host Field Supervisor can review and sign off."
              secondaryAction={
                <Button asChild size="sm" variant="outline" className="h-8 text-xs font-medium">
                  <Link href="/logbook">Add First Entry</Link>
                </Button>
              }
            />
          </div>
        )}
      </SectionCard>

      <AuditTrailPanel role="student" />
    </div>
  );
}

// --------------------------------------------------
// SUPERVISOR DASHBOARD TYPES
// --------------------------------------------------

export type SupervisorStudent = {
  id: number;
  student_number: string;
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

export type SupervisorPlacement = {
  id: number;
  start_date: string;
  end_date: string;
  status: string;
  student: SupervisorStudent | null;
  organization: {
    name: string;
  } | null;
  logbooks: StudentLogbook[];
};

export type SupervisorDashboardData = {
  supervisor: {
    job_title: string | null;
    department: string | null;
    organization: {
      name: string;
    } | null;
    university: {
      name: string;
    } | null;
  } | null;

  placements: SupervisorPlacement[];
  students: SupervisorStudent[];

  statistics: {
    totalPlacements: number;
    activePlacements: number;
    pendingPlacements: number;
    totalStudents: number;
    totalLogbooks: number;
    pendingLogbooks: number;
    approvedLogbooks: number;
    totalHours: number | string;
    attendanceShifts: number;
    totalMilestones: number;
    completedMilestones: number;
  };

  recentLogbooks: StudentLogbook[];
};

type SupervisorDashboardProps = {
  name: string;
  role: "supervisor" | "university_supervisor";
  dashboardData: SupervisorDashboardData;
};

// --------------------------------------------------
// SUPERVISOR DASHBOARD
// --------------------------------------------------

export function SupervisorDashboard({ name, role, dashboardData }: SupervisorDashboardProps) {
  const greeting = getGreeting();
  const { statistics, placements, students, recentLogbooks } = dashboardData;
  const firstName = name.split(" ")[0];
  const totalHours = Number(statistics.totalHours);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const placementChartData = useMemo(() => {
    return [
      { status: "Active", placements: statistics.activePlacements },
      { status: "Pending", placements: statistics.pendingPlacements },
      {
        status: "Other",
        placements:
          statistics.totalPlacements - statistics.activePlacements - statistics.pendingPlacements,
      },
    ];
  }, [statistics]);

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader
        eyebrow={
          role === "university_supervisor"
            ? dashboardData.supervisor?.university?.name ?? "University Supervision"
            : dashboardData.supervisor?.organization?.name ?? "Field Supervision"
        }
        title={`${greeting}, ${firstName}`}
        actions={
          <Button asChild size="sm" variant="outline" className="h-9 rounded-lg text-xs font-medium">
            <Link href="/students">View Assigned Students</Link>
          </Button>
        }
      />

      {/* PRIMARY KPIS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="My Students" value={statistics.totalStudents} />
        <KpiCard
          label="Active Placements"
          value={statistics.activePlacements}
          unit={`of ${statistics.totalPlacements}`}
        />
        <KpiCard label="Pending Logbooks" value={statistics.pendingLogbooks} />
        <KpiCard
          label="Recorded Hours"
          value={totalHours.toFixed(1)}
          unit="hrs"
        />
      </div>

      <StatStrip
        items={[
          { label: "Attendance Shifts", value: statistics.attendanceShifts },
          {
            label: "Milestones Completed",
            value: `${statistics.completedMilestones} / ${statistics.totalMilestones}`,
          },
          { label: "Total Logbooks", value: statistics.totalLogbooks },
          { label: "Approved Logbooks", value: statistics.approvedLogbooks },
        ]}
      />

      {/* PLACEMENT CHART */}
      <SectionCard
        title="Placement Distribution"
        description="Supervised placements grouped by status"
      >
        {statistics.totalPlacements > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={placementChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                <XAxis dataKey="status" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="placements"
                  name="Placements"
                  fill="var(--primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No placement records available yet.
          </p>
        )}
      </SectionCard>

      {/* SUPERVISED STUDENTS */}
      <SectionCard
        title="Supervised Students"
        description="Students assigned through attachment placements"
        contentClassName="p-0"
      >
        {students.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Student No.</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="px-5 py-3 font-medium text-foreground">
                      {student.user?.name ?? "Unknown"}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                      {student.student_number}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {student.program?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {student.program?.department?.name ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No students assigned yet.
          </p>
        )}
      </SectionCard>

      {/* SUPERVISED PLACEMENTS */}
      <SectionCard
        title="Supervised Placements"
        description="Placement schedules and current status"
        contentClassName="p-0"
      >
        {placements.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Start</th>
                  <th className="px-5 py-3">End</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {placements.map((placement) => (
                  <tr key={placement.id}>
                    <td className="px-5 py-3 font-medium text-foreground">
                      {placement.student?.user?.name ?? "Unknown"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {placement.organization?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(placement.start_date)}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(placement.end_date)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={placement.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No placements assigned yet.
          </p>
        )}
      </SectionCard>

      {/* RECENT LOGBOOK SUBMISSIONS */}
      <SectionCard
        title="Recent Logbook Submissions"
        description="Latest entries from supervised placements"
        contentClassName="p-0"
      >
        {recentLogbooks.length > 0 ? (
          <div className="divide-y divide-border/50">
            {recentLogbooks.map((log) => (
              <div key={log.id} className="flex flex-col gap-1.5 px-5 py-4">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <p className="text-sm font-medium text-foreground">{log.activities}</p>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {Number(log.hours_worked).toFixed(1)} hrs
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(log.log_date)}
                    </span>
                    <StatusPill status={log.status} />
                  </div>
                </div>
                {log.skills_learned && (
                  <p className="text-xs text-muted-foreground">
                    Skills: {log.skills_learned}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No logbook submissions yet.
          </p>
        )}
      </SectionCard>
    </div>
  );
}
