import { useState, useEffect } from "react";
import { router, usePage } from "@inertiajs/react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { InfoTooltip } from "@/components/dashboard/minimal-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  getStoredSupervisors,
  getStoredInternships,
  assignSupervisors,
  type MockSupervisor,
  type MockInternship,
} from "@/lib/mock-data";

type CohortRow = {
  placementId?: string;
  organizationId?: string;
  universityId?: string | undefined;
  studentId: string;
  regNo: string;
  name: string;
  course: string;
  company: string;
  department: string;
};

export default function AssignmentsPage() {
  const { props } = usePage<{ assignments?: any[]; supervisors?: any[] }>();
  const serverBacked = props.assignments !== undefined;
  const mapSupervisor = (s: any): MockSupervisor => ({
    id: String(s.id),
    full_name: s.user?.name ?? "Supervisor",
    email: s.user?.email ?? "",
    phone: s.phone ?? "",
    type: s.type === "university" ? "university" : "organization",
    title: s.job_title ?? "",
    organization_name: s.organization?.name,
    university_name: s.university?.name,
    organization_id: s.organization_id ? String(s.organization_id) : undefined,
    university_id: s.university_id ? String(s.university_id) : undefined,
    faculty_department: s.department ?? "",
    assigned_student_ids: [],
  });
  const mapPlacement = (p: any): MockInternship => ({
    id: String(p.id),
    student_id: String(p.student_id),
    organization_id: String(p.organization_id),
    supervisor_id: p.supervisor_id ? String(p.supervisor_id) : "",
    academic_supervisor_id: p.university_supervisor_id
      ? String(p.university_supervisor_id)
      : "",
    position: p.description ?? "",
    department: p.organization?.industry ?? "",
    start_date: p.start_date ? String(p.start_date).slice(0, 10) : "",
    end_date: p.end_date ? String(p.end_date).slice(0, 10) : "",
    required_days: 0,
    status: p.status ?? "pending",
  });
  const [supervisorsList, setSupervisorsList] = useState<MockSupervisor[]>(() =>
    props.supervisors !== undefined ? props.supervisors.map(mapSupervisor) : getStoredSupervisors(),
  );
  const [internshipsList, setInternshipsList] = useState<MockInternship[]>(() =>
    props.assignments !== undefined ? props.assignments.map(mapPlacement) : getStoredInternships(),
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [credentialModalStudent, setCredentialModalStudent] = useState<{
    student: {
      studentId: string;
      regNo: string;
      name: string;
      course: string;
      company: string;
      department: string;
    };
    orgSup?: MockSupervisor | undefined;
    academicSup?: MockSupervisor | undefined;
  } | null>(null);

  // Form state
  const [studentId, setStudentId] = useState("student-4");
  const [placementId, setPlacementId] = useState("");
  const [orgSupervisorId, setOrgSupervisorId] = useState("");
  const [academicSupervisorId, setAcademicSupervisorId] = useState("");

  useEffect(() => {
    if (props.supervisors !== undefined) setSupervisorsList(props.supervisors.map(mapSupervisor));
    if (props.assignments !== undefined) setInternshipsList(props.assignments.map(mapPlacement));
  }, [props.assignments, props.supervisors]);

  useEffect(() => {
    const handler = () => {
      if (serverBacked) return;
      setSupervisorsList(getStoredSupervisors());
      setInternshipsList(getStoredInternships());
    };
    window.addEventListener("internflow-data-change", handler);
    return () => window.removeEventListener("internflow-data-change", handler);
  }, [serverBacked]);

  const demoCohort: CohortRow[] = [
    {
      studentId: "student-1",
      regNo: "CS/2021/0042",
      name: "Alice Wanjiku",
      course: "BSc. Computer Science",
      company: "TechCorp Kenya Ltd",
      department: "Product Engineering",
    },
    {
      studentId: "student-2",
      regNo: "CS/2021/0088",
      name: "Brian Mwangi",
      course: "BSc. Telecommunications & Networking",
      company: "Safaricom PLC",
      department: "Infrastructure & Cloud",
    },
    {
      studentId: "student-3",
      regNo: "CS/2021/0015",
      name: "Carol Achieng",
      course: "BSc. Data Science & Analytics",
      company: "Kenya Commercial Bank",
      department: "Business Intelligence",
    },
    {
      studentId: "student-4",
      regNo: "CS/2021/0104",
      name: "Kevin Kiprono",
      course: "BSc. Computer Science (Cybersecurity)",
      company: "TechCorp Kenya Ltd",
      department: "InfoSec Operations",
    },
  ];

  const universityCohort: CohortRow[] = serverBacked
    ? (props.assignments ?? []).map((p: any) => ({
        placementId: String(p.id),
        organizationId: String(p.organization_id),
        universityId: p.student?.program?.department?.university_id
          ? String(p.student.program.department.university_id)
          : undefined,
        studentId: String(p.student_id),
        regNo: p.student?.student_number ?? `STU-${p.student_id}`,
        name: p.student?.user?.name ?? "Student",
        course: p.student?.program?.name ?? "Program",
        company: p.organization?.name ?? "Organization",
        department: p.organization?.industry ?? "",
      }))
    : demoCohort;

  const selectedRow = universityCohort.find(
    (item) => item.placementId === placementId || item.studentId === studentId,
  );
  const orgSupervisors = supervisorsList.filter(
    (s) =>
      s.type === "organization"
      && (!serverBacked || String(s.organization_id) === selectedRow?.organizationId),
  );
  const uniSupervisors = supervisorsList.filter(
    (s) =>
      s.type === "university"
      && (!serverBacked || String(s.university_id) === selectedRow?.universityId),
  );

  const openAssignModal = (id: string) => {
    const row = universityCohort.find((item) => item.placementId === id || item.studentId === id);
    const intern = internshipsList.find(
      (i) => i.id === row?.placementId || i.student_id === id,
    );
    setStudentId(row?.studentId ?? id);
    setPlacementId(row?.placementId ?? intern?.id ?? "");
    setOrgSupervisorId(intern?.supervisor_id ?? "");
    setAcademicSupervisorId(intern?.academic_supervisor_id ?? "");
    setAssignOpen(true);
  };

  const handleSave = () => {
    if (!studentId) {
      toast.error("Please select a student");
      return;
    }
    if (serverBacked && placementId) {
      router.put(
        `/assignments/${placementId}`,
        {
          supervisor_id: orgSupervisorId || null,
          university_supervisor_id: academicSupervisorId || null,
        },
        {
          preserveScroll: true,
          onSuccess: () => toast.success("Both supervisors assigned to the placement."),
          onError: () => toast.error("Could not save supervisor assignments."),
        },
      );
      setAssignOpen(false);
      return;
    }

    assignSupervisors(studentId, orgSupervisorId, academicSupervisorId);
    setSupervisorsList(getStoredSupervisors());
    setInternshipsList(getStoredInternships());
    setAssignOpen(false);

    const student = universityCohort.find((s) => s.studentId === studentId);
    toast.success("Organization & Field Supervisor Assigned!", {
      description: `Dual-supervision and pre-provisioned university login bound to ${student?.name ?? "student"}.`,
    });
  };

  // Metrics
  const dualAssignedCount = universityCohort.filter((student) => {
    const intern = internshipsList.find(
      (i) => i.id === student.placementId || i.student_id === student.studentId,
    );
    return intern?.supervisor_id && intern?.academic_supervisor_id;
  }).length;

  const missingAcademicCount = universityCohort.filter((student) => {
    const intern = internshipsList.find(
      (i) => i.id === student.placementId || i.student_id === student.studentId,
    );
    return !intern?.academic_supervisor_id;
  }).length;

  return (
    <div className="space-y-6 antialiased">
      <div className="flex flex-col gap-4 border-b border-border/50 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Dual Supervision
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Supervisor &amp; Organization Pairing
          </h1>
        </div>

        <Button
          onClick={() => {
            const first = universityCohort[0];
            if (first) openAssignModal(first.placementId ?? first.studentId);
          }}
          disabled={universityCohort.length === 0}
          size="sm"
          className="rounded-lg font-medium text-xs h-9 shrink-0"
        >
          <Plus className="mr-1.5 size-4" />
          Assign Student Pair
        </Button>
      </div>

      {/* ── Summary Metrics ── */}
      <div className="grid gap-4 sm:grid-cols-4">
        <KpiCard label="Total Placed Candidates" value={universityCohort.length} />
        <KpiCard
          label="Dual-Supervised Rate"
          value={`${universityCohort.length ? Math.round((dualAssignedCount / universityCohort.length) * 100) : 0}%`}
        />
        <KpiCard label="Missing University Supervisor" value={missingAcademicCount} />
        <KpiCard label="Available Supervisors" value={supervisorsList.length} />
      </div>

      {/* ── Candidate Pairing Table ── */}
      <Card className="rounded-xl border border-border/60 bg-card shadow-none">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <CardTitle className="text-base font-semibold">
              Candidate Supervisor Allocation Matrix
            </CardTitle>
            <InfoTooltip text="Assigning a host organization pairs the designated Host Field Supervisor and issues a pre-provisioned university login tied to that candidate" />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Host Organization</TableHead>
                <TableHead>Host Field Supervisor</TableHead>
                <TableHead>University Supervisor</TableHead>
                <TableHead>Supervision Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {universityCohort.map((student) => {
                const intern = internshipsList.find(
                  (i) => i.id === student.placementId || i.student_id === student.studentId,
                );
                const orgSup = supervisorsList.find((s) => s.id === intern?.supervisor_id);
                const academicSup = supervisorsList.find(
                  (s) => s.id === intern?.academic_supervisor_id,
                );
                const isComplete = orgSup && academicSup;

                return (
                  <TableRow key={student.placementId ?? student.studentId}>
                    <TableCell className="font-semibold text-foreground">
                      <div>
                        <p>{student.name}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {student.regNo} • {student.course.split(" ")[1]}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">{student.company}</p>
                      <p className="text-[11px]">{student.department}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {orgSup ? (
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{orgSup.full_name}</p>
                          <p className="text-[11px] font-mono text-muted-foreground truncate max-w-[200px]">
                            {orgSup.email}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border/60">
                            <Lock className="size-2.5" /> Bound to {student.name.split(" ")[0]}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Unassigned
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {academicSup ? (
                        <div>
                          <p className="font-medium text-foreground">{academicSup.full_name}</p>
                          <p className="text-[11px] text-muted-foreground">{academicSup.title}</p>
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Unassigned
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={isComplete ? "secondary" : "outline"}
                        className="text-xs"
                      >
                        {isComplete ? "Dual-Supervised" : "Needs Allocation"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!serverBacked && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setCredentialModalStudent({ student, orgSup, academicSup })
                            }
                            className="text-xs h-7.5"
                          >
                            <KeyRound className="mr-1 size-3" /> Credentials
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAssignModal(student.placementId ?? student.studentId)}
                          className="text-xs h-7.5"
                        >
                          Pair Supervisors →
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* ── Assign Supervisors Modal ── */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCheck className="size-5 text-primary" />
              Assign Organization & Dual Supervisors
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Assigning a host organization pairs the designated Host Field Supervisor and
              issues a pre-provisioned university login tied strictly to this student.
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Student Candidate *</Label>
              <Select
                value={serverBacked ? placementId : studentId}
                onValueChange={(value) => {
                  const row = universityCohort.find(
                    (item) => item.placementId === value || item.studentId === value,
                  );
                  setStudentId(row?.studentId ?? value);
                  setPlacementId(row?.placementId ?? "");
                  const assignment = internshipsList.find(
                    (item) => item.id === row?.placementId || item.student_id === row?.studentId,
                  );
                  setOrgSupervisorId(assignment?.supervisor_id ?? "");
                  setAcademicSupervisorId(assignment?.academic_supervisor_id ?? "");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Choose candidate" />
                </SelectTrigger>
                <SelectContent>
                  {universityCohort.map((s) => (
                    <SelectItem
                      key={s.placementId ?? s.studentId}
                      value={serverBacked ? s.placementId ?? s.studentId : s.studentId}
                    >
                      {s.name} ({s.regNo}) • {s.company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">
                  Host Organization & Host Field Supervisor *
                </Label>
                <Badge
                  variant="outline"
                  className="text-[9px] border-amber-300 text-amber-700 bg-amber-50"
                >
                  Host Field Supervisor
                </Badge>
              </div>
              <Select value={orgSupervisorId} onValueChange={setOrgSupervisorId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select Host Organization & Host Field Supervisor" />
                </SelectTrigger>
                <SelectContent>
                  {orgSupervisors.map((sup) => (
                    <SelectItem key={sup.id} value={sup.id}>
                      {sup.organization_name} • {sup.full_name} ({sup.title})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground pt-0.5">
                The Host Field Supervisor must belong to this placement&apos;s host organization.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">
                  University Supervisor
                </Label>
                <Badge
                  variant="outline"
                  className="text-[9px] border-indigo-300 text-indigo-700 bg-indigo-50"
                >
                  University
                </Badge>
              </div>
              <Select value={academicSupervisorId} onValueChange={setAcademicSupervisorId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select University Supervisor" />
                </SelectTrigger>
                <SelectContent>
                  {uniSupervisors.map((sup) => (
                    <SelectItem key={sup.id} value={sup.id}>
                      {sup.full_name} • {sup.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="p-3 rounded-xl bg-muted/50 border border-border/60 text-xs text-muted-foreground space-y-1">
              <p className="font-semibold text-foreground">Accreditation Mandate:</p>
              <p className="text-[11px]">
              Both supervisors can review assigned placement activity and submit evaluations.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignOpen(false)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave}>
                Save Supervisor Pair
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── View Dispatched University Credentials Modal ── */}
      <Dialog
        open={!!credentialModalStudent}
        onOpenChange={(open) => !open && setCredentialModalStudent(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-primary" />
              University-Dispatched Field Supervisor Login
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Pre-provisioned corporate credentials generated by the University Administrator and
              tied strictly to this student's placement.
            </DialogDescription>
          </DialogHeader>

          {credentialModalStudent && (
            <div className="space-y-3.5 py-2 text-xs">
              <div className="rounded-lg bg-muted/50 p-3 space-y-1 border border-border/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Assigned Student:</span>
                  <span className="font-bold text-foreground">
                    {credentialModalStudent.student.name} ({credentialModalStudent.student.regNo})
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Host Organization:</span>
                  <span className="font-semibold text-foreground">
                    {credentialModalStudent.student.company}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Department:</span>
                  <span>{credentialModalStudent.student.department}</span>
                </div>
              </div>

              <div className="space-y-2 border rounded-lg p-3 bg-card border-border">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-foreground">
                    Field Supervisor Identity
                  </span>
                  <Badge
                    variant="outline"
                    className="border-emerald-300 text-emerald-700 bg-emerald-50 text-[10px]"
                  >
                    Active • Pre-Provisioned
                  </Badge>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">
                    Supervisor Full Name:
                  </span>
                  <span className="font-semibold text-foreground">
                    {credentialModalStudent.orgSup?.full_name ?? "James Otieno"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">
                    Corporate Login Email:
                  </span>
                  <span className="font-mono font-medium text-primary">
                    {credentialModalStudent.orgSup?.email ?? "james.otieno@techcorp.co.ke"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">
                    Initial University Token / Passphrase:
                  </span>
                  <span className="font-mono text-muted-foreground">Attach2026!TechCorp#Kenya</span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 text-[11px] text-muted-foreground leading-relaxed flex items-start gap-2">
                <Lock className="size-4 text-primary shrink-0 mt-0.5" />
                <span>
                  <strong>Strict Scoping Guarantee:</strong> When this field supervisor logs in,
                  they will only have visibility and approval authority over{" "}
                  <strong>{credentialModalStudent.student.name}</strong>. They cannot self-register
                  or modify general university databases.
                </span>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  size="sm"
                  onClick={() => {
                    const text = `InternTrack Field Supervisor Credentials\nOrganization: ${credentialModalStudent.student.company}\nSupervisor: ${credentialModalStudent.orgSup?.full_name ?? "James Otieno"}\nLogin: ${credentialModalStudent.orgSup?.email ?? "james.otieno@techcorp.co.ke"}\nAssigned Student: ${credentialModalStudent.student.name} (${credentialModalStudent.student.regNo})`;
                    navigator.clipboard?.writeText(text);
                    toast.success("Dispatched credentials copied to clipboard!");
                  }}
                  className="w-full text-xs font-semibold"
                >
                  <Copy className="mr-1.5 size-3.5" />
                  Copy Dispatched Credentials
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
