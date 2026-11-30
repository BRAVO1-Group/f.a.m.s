import { KpiCard } from "@/components/dashboard/kpi-card";
import {
  DashboardHeader,
  SectionCard,
  StatStrip,
  StatusPill,
} from "@/components/dashboard/minimal-ui";

export type UniversityAdmin = {
  id: number;
  name: string;
  email: string;
  roles: {
    id: number;
    name: string;
    slug: string;
  }[];
};

export type UniversityStudent = {
  id: number;
  student_number: string;
  year_of_study: number;
  status: string;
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

export type UniversityPlacement = {
  id: number;
  start_date: string;
  end_date: string;
  status: string;
  student: UniversityStudent | null;
  organization: {
    name: string;
  } | null;
  supervisor: {
    user: {
      name: string;
    } | null;
  } | null;
};

export type UniversityAdminDashboardData = {
  university: {
    id: number;
    name: string;
    code: string;
  } | null;

  admins: UniversityAdmin[];

  departments: {
    id: number;
    name: string;
    programs: {
      id: number;
      name: string;
    }[];
  }[];

  students: UniversityStudent[];

  placements: UniversityPlacement[];

  statistics: {
    totalDepartments: number;
    totalPrograms: number;
    totalStudents: number;
    totalPlacements: number;
    activePlacements: number;
    pendingPlacements: number;
    totalLogbooks: number;
    submittedLogbooks: number;
    approvedLogbooks: number;
    attendanceShifts: number;
    totalMilestones: number;
    completedMilestones: number;
  };

  recentPlacements: UniversityPlacement[];
};

type Props = {
  userId: string;
  name: string;
  role: string;
  dashboardData: UniversityAdminDashboardData;
};

export function UniversityAdminDashboard({ userId, name, role, dashboardData }: Props) {
  void userId;
  void role;

  const { university, admins, departments, students, placements, statistics, recentPlacements } =
    dashboardData;

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <DashboardHeader
        eyebrow={university ? `${university.name} (${university.code})` : "University Administration"}
        title={`Welcome back, ${name}`}
      />

      {/* PRIMARY KPIS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Students" value={statistics.totalStudents} />
        <KpiCard
          label="Active Placements"
          value={statistics.activePlacements}
          unit={`of ${statistics.totalPlacements}`}
        />
        <KpiCard label="Submitted Logbooks" value={statistics.submittedLogbooks} />
        <KpiCard label="Attendance Shifts" value={statistics.attendanceShifts} />
      </div>

      <StatStrip
        items={[
          { label: "Departments", value: statistics.totalDepartments },
          { label: "Academic Programs", value: statistics.totalPrograms },
          { label: "Total Logbooks", value: statistics.totalLogbooks },
          {
            label: "Milestones Completed",
            value: `${statistics.completedMilestones} / ${statistics.totalMilestones}`,
          },
        ]}
      />

      {/* DEPARTMENTS */}
      <SectionCard
        title="Academic Departments"
        description="Departments and programs under your university"
      >
        {departments.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No departments registered yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {departments.map((department) => (
              <div
                key={department.id}
                className="rounded-lg border border-border/60 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{department.name}</h3>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {department.programs.length} programs
                  </span>
                </div>
                {department.programs.length > 0 ? (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {department.programs.map((program) => (
                      <li key={program.id}>· {program.name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">No programs registered.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* UNIVERSITY ADMINS */}
      <SectionCard
        title="University Administrators"
        description="Administrators assigned to this university"
        contentClassName="p-0"
      >
        {admins.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No university administrators found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Administrator</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {admins.map((admin) => (
                  <tr key={admin.id}>
                    <td className="px-5 py-3 font-medium text-foreground">{admin.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{admin.email}</td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {admin.roles.map((r) => r.name).join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* STUDENTS */}
      <SectionCard
        title="Registered Students"
        description="Students enrolled in programs under this university"
        contentClassName="p-0"
      >
        {students.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No students registered yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Student No.</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Year</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-foreground">
                        {student.user?.name ?? "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {student.user?.email ?? "No email"}
                      </p>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                      {student.student_number}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {student.program?.name ?? "Not assigned"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {student.program?.department?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums">
                      Year {student.year_of_study}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={student.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* PLACEMENTS */}
      <SectionCard
        title="University Placements"
        description="Industrial placements for enrolled students"
        contentClassName="p-0"
      >
        {placements.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No placements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs font-medium text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Supervisor</th>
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
                      {placement.organization?.name ?? "Not assigned"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {placement.supervisor?.user?.name ?? "Not assigned"}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {placement.start_date}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                      {placement.end_date}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={placement.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* RECENT PLACEMENTS */}
      <SectionCard
        title="Recent Placements"
        description="Latest placement records from your university"
        contentClassName="p-0"
      >
        {recentPlacements.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No recent placements available.
          </p>
        ) : (
          <div className="divide-y divide-border/50">
            {recentPlacements.map((placement) => (
              <div
                key={placement.id}
                className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {placement.student?.user?.name ?? "Unknown student"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {placement.organization?.name ?? "No organization assigned"} ·{" "}
                    <span className="tabular-nums">
                      {placement.start_date} – {placement.end_date}
                    </span>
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
