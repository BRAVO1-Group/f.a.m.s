import { useEffect, useState } from "react";
import { Link, useForm, usePage } from "@inertiajs/react";
import { BookOpen, ChevronRight, Search, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { useAppUser } from "@/lib/app-user";
import {
  getStoredSupervisors,
  type MockSupervisor,
} from "@/lib/mock-data";

type RegisteredStudentAccount = {
  id: number;
  name: string;
  email: string;
  created_at: string;
  registration_program_id: number;
  registration_program: {
    id: number;
    name: string;
    department: { name: string } | null;
  } | null;
};

export default function StudentsPage() {
  const { userId, role } = useAppUser();
  const { props } = usePage<{
    students?: any[];
    registeredStudentAccounts?: RegisteredStudentAccount[];
    programs?: Array<{
      id: number;
      name: string;
      code?: string | null;
      department?: { name: string } | null;
    }>;
    supervisor?: {
      organization?: { name: string } | null;
      university?: { name: string } | null;
    } | null;
  }>();
  const serverBacked = props.students !== undefined;
  const canCreateStudents = serverBacked && role === "uni_admin";
  const [supervisorsList, setSupervisorsList] = useState<MockSupervisor[]>(getStoredSupervisors);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRegisteredAccount, setSelectedRegisteredAccount] =
    useState<RegisteredStudentAccount | null>(null);
  const studentForm = useForm({
    user_id: "",
    name: "",
    email: "",
    student_number: "",
    phone: "",
    year_of_study: 3,
    program_id: props.programs?.[0]?.id.toString() ?? "",
  });

  useEffect(() => {
    const handler = () => {
      setSupervisorsList(getStoredSupervisors());
    };
    window.addEventListener("internflow-data-change", handler);
    return () => window.removeEventListener("internflow-data-change", handler);
  }, []);

  const defaultCohort = [
    {
      studentId: "student-1",
      regNo: "CS/2021/0042",
      name: "Alice Wanjiku",
      role: "Software Engineering Intern",
      course: "BSc. Computer Science",
      company: "TechCorp Kenya Ltd",
      department: "Product Engineering",
      daysLogged: 42,
      targetDays: 60,
      status: "On Track",
    },
    {
      studentId: "student-2",
      regNo: "CS/2021/0088",
      name: "Brian Mwangi",
      role: "Cloud & Network Engineering Intern",
      course: "BSc. Telecommunications & Networking",
      company: "Safaricom PLC",
      department: "Infrastructure & Cloud",
      daysLogged: 39,
      targetDays: 60,
      status: "On Track",
    },
    {
      studentId: "student-3",
      regNo: "CS/2021/0015",
      name: "Carol Achieng",
      role: "Data Science & BI Intern",
      course: "BSc. Data Science & Analytics",
      company: "Kenya Commercial Bank",
      department: "Business Intelligence",
      daysLogged: 60,
      targetDays: 60,
      status: "Clearance Granted",
    },
    {
      studentId: "student-4",
      regNo: "CS/2021/0104",
      name: "Kevin Kiprono",
      role: "Cybersecurity Analyst Intern",
      course: "BSc. Computer Science (Cybersecurity)",
      company: "TechCorp Kenya Ltd",
      department: "InfoSec Operations",
      daysLogged: 18,
      targetDays: 60,
      status: "In Progress",
    },
  ];

  const universityCohort =
    serverBacked
      ? (props.students ?? []).map((s: any) => {
          const activePlacement = s.placements?.[0];
          const days = s.attendances?.filter(
            (attendance: { verification_status?: string }) =>
              attendance.verification_status === "approved",
          ).length ??
            activePlacement?.logbooks?.length ??
            18;
          return {
            studentId: String(s.id),
            regNo: s.student_number || `REG/${s.id}`,
            name: s.user?.name ?? "Student",
            role: s.program?.name ? `${s.program.name} Intern` : "Software Engineering Intern",
            course: s.program?.name ?? "BSc. Computer Science",
            company: activePlacement?.organization?.name ?? "TechCorp Uganda Ltd",
            department: activePlacement?.organization?.industry ?? "Product Engineering",
            daysLogged: days,
            targetDays: 60,
            status: days >= 60 ? "Clearance Granted" : s.status === "active" ? "On Track" : "In Progress",
          };
        })
      : defaultCohort;

  const isSupervisor =
    role === "supervisor" || role === "university_supervisor" || role === "org_admin";
  const mockSupervisor =
    supervisorsList.find((s) => s.user_id === userId || s.id === userId) ||
    supervisorsList.find((s) => s.type === "organization") ||
    supervisorsList[0];

  const assignedStudentIds =
    mockSupervisor?.assigned_student_ids && mockSupervisor.assigned_student_ids.length > 0
      ? mockSupervisor.assigned_student_ids
      : ["student-1", "student-4"];

  const scopedCohort = isSupervisor && !serverBacked
    ? universityCohort.filter((s) => assignedStudentIds.includes(s.studentId))
    : universityCohort;
  const supervisorLabel = serverBacked
    ? props.supervisor?.university?.name ??
      props.supervisor?.organization?.name ??
      "Student Placement Management"
    : mockSupervisor?.organization_name ?? "Host Organization";
  const programs = props.programs ?? [];
  const registeredStudentAccounts = props.registeredStudentAccounts ?? [];

  const handleCreateStudent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    studentForm.post(selectedRegisteredAccount ? "/students/complete-registration" : "/students", {
      preserveScroll: true,
      onSuccess: () => {
        toast.success(
          selectedRegisteredAccount
            ? "Student profile linked to the registered account"
            : "Student account created",
        );
        setCreateOpen(false);
        setSelectedRegisteredAccount(null);
        studentForm.reset();
      },
      onError: () =>
        toast.error(
          selectedRegisteredAccount
            ? "Could not link the student profile"
            : "Could not create student account",
        ),
    });
  };

  const openRegisteredAccount = (account: RegisteredStudentAccount) => {
    setSelectedRegisteredAccount(account);
    studentForm.setData({
      user_id: String(account.id),
      name: account.name,
      email: account.email,
      student_number: "",
      phone: "",
      year_of_study: 3,
      program_id: String(account.registration_program_id),
    });
    setCreateOpen(true);
  };

  const filtered = scopedCohort.filter((s) => {
    if (search) {
      const q = search.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.regNo.toLowerCase().includes(q) ||
        s.company.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const avgDaysLogged =
    scopedCohort.length > 0
      ? (
          scopedCohort.reduce((acc, curr) => acc + curr.daysLogged, 0) / scopedCohort.length
        ).toFixed(1)
      : "0";
  const avgPct =
    scopedCohort.length > 0
      ? Math.round(
          scopedCohort.reduce((acc, curr) => acc + (curr.daysLogged / curr.targetDays) * 100, 0) /
            scopedCohort.length,
        )
      : 0;

  return (
    <div className="dashboard-page space-y-6 antialiased">
      <div className="flex flex-col gap-4 border-b border-border/50 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {canCreateStudents ? "Account Management" : supervisorLabel}
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            {canCreateStudents ? "Student Accounts" : "Assigned Student Interns"}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canCreateStudents && (
            <Button
              onClick={() => {
                setSelectedRegisteredAccount(null);
                studentForm.reset();
                setCreateOpen(true);
              }}
              size="sm"
              className="h-9 rounded-lg text-xs font-medium gap-1.5"
            >
              <UserPlus className="size-3.5" />
              Create Student Account
            </Button>
          )}
          <Button
            asChild
            size="sm"
            className="h-9 rounded-lg text-xs font-medium gap-1.5"
          >
            <Link href="/review">
              <BookOpen className="size-3.5" />
              Review Submissions Queue
            </Link>
          </Button>
        </div>
      </div>

      {canCreateStudents && registeredStudentAccounts.length > 0 && (
        <Card className="border-border/70">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-base">New student registrations</CardTitle>
            <CardDescription>
              Students choose their program during sign-up. Complete the remaining academic profile
              details before they use placement features.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 p-5 pt-2">
            {registeredStudentAccounts.map((account) => (
              <div
                key={account.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border/60 p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium">{account.name}</p>
                  <p className="text-xs text-muted-foreground">{account.email}</p>
                  <p className="text-xs text-muted-foreground">
                    Chosen program: {account.registration_program?.name ?? "Unavailable"}
                    {account.registration_program?.department?.name
                      ? ` · ${account.registration_program.department.name}`
                      : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    !account.registration_program ||
                    !programs.some((program) => program.id === account.registration_program_id)
                  }
                  onClick={() => openRegisteredAccount(account)}
                >
                  Complete student profile
                </Button>
              </div>
            ))}
            {registeredStudentAccounts.some(
              (account) => !programs.some((program) => program.id === account.registration_program_id),
            ) && (
              <p className="text-xs text-muted-foreground">
                Reactivate the program selected by each student before completing their profile.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── 4 Quiet KPI Summary Cards ── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Assigned Candidates" value={scopedCohort.length} unit="students" />
        <KpiCard label="Average Completion" value={`${avgPct}%`} />
        <KpiCard label="Pending Logbooks" value={2} unit="entries" />
        <KpiCard
          label="Clearance Ready"
          value={scopedCohort.filter((s) => s.daysLogged >= 60).length}
          unit="students"
        />
      </div>

      {/* ── Search Bar ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
          <Input
            placeholder="Search student name, reg no, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* ── Clean Minimalist Student Cards (Click Card -> Detailed Student Page) ── */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Matching Student Interns"
          description="No assigned interns match your current search query."
          {...(canCreateStudents && !search
            ? {
                actionLabel: "Create Student Account",
                onAction: () => setCreateOpen(true),
              }
            : {})}
          secondaryAction={
            search ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSearch("")}
                className="h-8 text-xs font-medium"
              >
                Clear Search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((student) => {
            const pct = Math.min(
              100,
              Math.round((student.daysLogged / student.targetDays) * 100),
            );
            const initials = student.name
              .split(" ")
              .map((part: string) => part[0] ?? "")
              .join("");

            return (
              <Link
                key={student.studentId}
                href={`/students/${student.studentId}`}
                className="group block focus:outline-none"
              >
                <Card className="rounded-xl border border-border/60 bg-card transition-all duration-150 hover:border-foreground/25 hover:shadow-sm">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="size-10 shrink-0 rounded-lg">
                          <AvatarFallback className="rounded-lg bg-muted text-foreground font-semibold text-xs">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground group-hover:text-[#589E10] dark:group-hover:text-primary transition-colors">
                            {student.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground mt-0.5">
                            <span className="font-mono">{student.regNo}</span> · {student.role}
                          </p>
                        </div>
                      </div>

                      <Badge variant="secondary" className="text-[11px] font-medium shrink-0">
                        {student.status}
                      </Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {student.company} · {student.department}
                        </span>
                        <span className="font-mono font-medium text-foreground">
                          {student.daysLogged} / {student.targetDays} days ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>

                    <div className="flex items-center justify-between border-t border-border/50 pt-3 text-xs">
                      <span className="text-muted-foreground">{student.course}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground group-hover:translate-x-0.5 transition-transform">
                        Open Detailed Page
                        <ChevronRight className="size-3.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {canCreateStudents && (
        <Dialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) {
              setSelectedRegisteredAccount(null);
              studentForm.reset();
            }
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="size-5 text-primary" />
                {selectedRegisteredAccount ? "Complete Student Profile" : "Create Student Account"}
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed">
                {selectedRegisteredAccount
                  ? "Complete the profile using the program selected by the student."
                  : "Create the student login and academic profile. The student will be linked to the selected program."}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateStudent} className="space-y-4 py-2">
              <div className="grid gap-4 sm:grid-cols-2">
                {selectedRegisteredAccount ? (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold">Registered student account</Label>
                    <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm">
                      <p className="font-medium">{selectedRegisteredAccount.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedRegisteredAccount.email}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Program: {selectedRegisteredAccount.registration_program?.name ?? "Unavailable"}
                        {selectedRegisteredAccount.registration_program?.department?.name
                          ? ` · ${selectedRegisteredAccount.registration_program.department.name}`
                          : ""}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="student-name" className="text-xs font-semibold">
                        Full name *
                      </Label>
                      <Input
                        id="student-name"
                        value={studentForm.data.name}
                        onChange={(event) => studentForm.setData("name", event.target.value)}
                        required
                        maxLength={255}
                        autoComplete="name"
                      />
                      {studentForm.errors.name && (
                        <p className="text-xs text-destructive">{studentForm.errors.name}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="student-email" className="text-xs font-semibold">
                        Email *
                      </Label>
                      <Input
                        id="student-email"
                        type="email"
                        value={studentForm.data.email}
                        onChange={(event) => studentForm.setData("email", event.target.value)}
                        required
                        maxLength={255}
                        autoComplete="email"
                      />
                      {studentForm.errors.email && (
                        <p className="text-xs text-destructive">{studentForm.errors.email}</p>
                      )}
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="student-number" className="text-xs font-semibold">
                    Student / registration number *
                  </Label>
                  <Input
                    id="student-number"
                    value={studentForm.data.student_number}
                    onChange={(event) => studentForm.setData("student_number", event.target.value)}
                    required
                    maxLength={100}
                  />
                  {studentForm.errors.student_number && (
                    <p className="text-xs text-destructive">{studentForm.errors.student_number}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="student-phone" className="text-xs font-semibold">
                    Phone
                  </Label>
                  <Input
                    id="student-phone"
                    type="tel"
                    value={studentForm.data.phone}
                    onChange={(event) => studentForm.setData("phone", event.target.value)}
                    maxLength={50}
                    autoComplete="tel"
                  />
                  {studentForm.errors.phone && (
                    <p className="text-xs text-destructive">{studentForm.errors.phone}</p>
                  )}
                </div>

                {!selectedRegisteredAccount && (
                  <div className="space-y-1.5">
                    <Label htmlFor="student-program" className="text-xs font-semibold">
                      Program
                    </Label>
                    <select
                      id="student-program"
                      value={studentForm.data.program_id}
                      onChange={(event) => studentForm.setData("program_id", event.target.value)}
                      required={programs.length > 0}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">
                        {programs.length > 0 ? "Select a program" : "No active programs available"}
                      </option>
                      {programs.map((program) => (
                        <option key={program.id} value={program.id}>
                          {program.name}
                          {program.department?.name ? ` — ${program.department.name}` : ""}
                        </option>
                      ))}
                    </select>
                    {studentForm.errors.program_id && (
                      <p className="text-xs text-destructive">{studentForm.errors.program_id}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="student-year" className="text-xs font-semibold">
                    Year of study
                  </Label>
                  <Input
                    id="student-year"
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={studentForm.data.year_of_study}
                    onChange={(event) =>
                      studentForm.setData("year_of_study", Number(event.target.value))
                    }
                  />
                  {studentForm.errors.year_of_study && (
                    <p className="text-xs text-destructive">{studentForm.errors.year_of_study}</p>
                  )}
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  disabled={studentForm.processing}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={studentForm.processing}>
                  {studentForm.processing
                    ? "Saving..."
                    : selectedRegisteredAccount
                      ? "Link Student Profile"
                      : "Create Student"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
