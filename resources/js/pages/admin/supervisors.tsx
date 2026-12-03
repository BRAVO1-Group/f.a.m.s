import { useState, useEffect } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import {
  Building2,
  Copy,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  getStoredSupervisors,
  addSupervisor,
  updateSupervisor,
  deleteSupervisor,
  type MockSupervisor,
  type SupervisorType,
} from "@/lib/mock-data";

type SupervisorVerificationRequest = {
  id: number;
  supervisor_name: string;
  job_title: string;
  email: string;
  phone: string;
  student: {
    student_number: string | null;
    user: { name: string } | null;
  } | null;
  prospective_company: { name: string } | null;
};

export default function SupervisorsPage() {
  const { props } = usePage<{
    supervisors?: any[];
    verificationRequests?: SupervisorVerificationRequest[];
    organizations?: any[];
    universities?: any[];
  }>();
  const serverBacked = props.supervisors !== undefined;
  const [supervisorsList, setSupervisorsList] = useState<MockSupervisor[]>(() => {
    if (props.supervisors !== undefined) {
      return props.supervisors.map((s: any) => ({
        id: String(s.id),
        full_name: s.user?.name ?? "Supervisor",
        email: s.user?.email ?? "",
        phone: s.phone ?? "+256 700 000 000",
        type: s.type === "university" ? "university" : "organization",
        title: s.job_title ?? "Host Field Supervisor",
        organization_name: s.organization?.name,
        university_name: s.university?.name,
        organization_id: s.organization_id ? String(s.organization_id) : undefined,
        university_id: s.university_id ? String(s.university_id) : undefined,
        faculty_department: s.department ?? undefined,
        assigned_student_ids: [
          ...(s.placements ?? []),
          ...(s.university_placements ?? []),
        ].map((p: any) => String(p.student_id)),
      }));
    }
    return getStoredSupervisors();
  });
  const [filter, setFilter] = useState<"all" | "organization" | "university">("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSupervisorId, setEditingSupervisorId] = useState<string | null>(null);
  const [deletingSupervisor, setDeletingSupervisor] = useState<MockSupervisor | null>(null);
  const [selectedSupervisorCreds, setSelectedSupervisorCreds] = useState<MockSupervisor | null>(
    null,
  );

  const [supervisorType, setSupervisorType] = useState<SupervisorType>("organization");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [title, setTitle] = useState("Senior Lead Architect & Host Field Supervisor");
  const [orgOrUni, setOrgOrUni] = useState(props.organizations?.[0]?.name ?? "");
  const [deptOrFaculty, setDeptOrFaculty] = useState("");

  useEffect(() => {
    if (props.supervisors !== undefined) {
      const serverSupervisors: MockSupervisor[] = props.supervisors.map((s: any) => ({
        id: String(s.id),
        full_name: s.user?.name ?? "Supervisor",
        email: s.user?.email ?? "",
        phone: s.phone ?? "+256 700 000 000",
        type: s.type === "university" ? "university" : "organization",
        title: s.job_title ?? "Host Field Supervisor",
        organization_name: s.organization?.name,
        university_name: s.university?.name,
        organization_id: s.organization_id ? String(s.organization_id) : undefined,
        university_id: s.university_id ? String(s.university_id) : undefined,
        faculty_department: s.department ?? undefined,
        assigned_student_ids: [
          ...(s.placements ?? []),
          ...(s.university_placements ?? []),
        ].map((p: any) => String(p.student_id)),
      }));
      setSupervisorsList(serverSupervisors);
    }
  }, [props.supervisors]);

  useEffect(() => {
    const handler = () => {
      if (props.supervisors === undefined) {
        setSupervisorsList(getStoredSupervisors());
      }
    };
    window.addEventListener("internflow-data-change", handler);
    return () => window.removeEventListener("internflow-data-change", handler);
  }, [props.supervisors]);

  const openEditSupervisor = (sup: MockSupervisor) => {
    setEditingSupervisorId(sup.id);
    setFullName(sup.full_name);
    setEmail(sup.email);
    setPhone(sup.phone);
    setTitle(sup.title);
    setSupervisorType(sup.type);
    setOrgOrUni(
      sup.type === "university"
        ? sup.university_name ?? ""
        : sup.organization_name ?? "",
    );
    setDeptOrFaculty(sup.faculty_department ?? "");
    setCreateOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !title.trim() || !orgOrUni) {
      toast.warning("Empty Form Warning", {
        description: "Please complete the supervisor's name, email, affiliation, and job title.",
      });
      return;
    }

    const affiliations = supervisorType === "organization"
      ? props.organizations ?? []
      : props.universities ?? [];
    const affiliation = affiliations.find((item: any) => item.name === orgOrUni);
    const payload = {
      type: supervisorType,
      name: fullName.trim(),
      email: email.trim(),
      phone: phone.trim() || "+256 700 000 000",
      job_title: title.trim(),
      organization_id: supervisorType === "organization" ? affiliation?.id : null,
      organization_name: supervisorType === "organization" ? orgOrUni : null,
      university_id: supervisorType === "university" ? affiliation?.id : null,
      department: deptOrFaculty.trim() || null,
    };

    if (editingSupervisorId) {
      if (props.supervisors !== undefined) {
        router.put(`/supervisors/${editingSupervisorId}`, {
          name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          job_title: title.trim(),
          department: deptOrFaculty.trim() || null,
        }, {
          preserveScroll: true,
          onSuccess: () => toast.success("Supervisor account updated"),
          onError: () => toast.error("Could not update supervisor account"),
        });
        setCreateOpen(false);
        setEditingSupervisorId(null);
        return;
      }

      updateSupervisor(editingSupervisorId, {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || "+254 700 000 000",
        type: supervisorType,
        title: title.trim(),
        organization_name: supervisorType === "organization" ? orgOrUni : undefined,
        university_name: supervisorType === "university" ? orgOrUni : undefined,
        faculty_department: deptOrFaculty.trim() || undefined,
      });
      setSupervisorsList(getStoredSupervisors());

      setCreateOpen(false);
      setEditingSupervisorId(null);
      toast.success("Supervisor account updated");
    } else {
      if (props.supervisors !== undefined) {
        router.post("/supervisors", payload, {
          preserveScroll: true,
          onSuccess: () => toast.success(`${supervisorType === "university" ? "University" : "Field"} supervisor created`),
          onError: () => toast.error("Could not create supervisor account"),
        });
        setCreateOpen(false);
        setFullName("");
        setEmail("");
        setPhone("");
        setTitle("");
        setOrgOrUni("");
        setDeptOrFaculty("");
        return;
      }

      addSupervisor({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || "+254 700 000 000",
        type: supervisorType,
        title: title.trim(),
        organization_name: supervisorType === "organization" ? orgOrUni : undefined,
        university_name: supervisorType === "university" ? orgOrUni : undefined,
        faculty_department: deptOrFaculty.trim() || undefined,
      });

      setSupervisorsList(getStoredSupervisors());
      setCreateOpen(false);

      toast.success("Supervisor Account Created!", {
        description: `${fullName} has been provisioned at ${orgOrUni}.`,
      });
    }

    setFullName("");
    setEmail("");
    setPhone("");
    setTitle("Senior Lead Architect & Host Field Supervisor");
    setDeptOrFaculty("");
  };

  const filtered = supervisorsList.filter((s) => {
    if (filter !== "all" && s.type !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.organization_name && s.organization_name.toLowerCase().includes(q)) ||
        (s.university_name && s.university_name.toLowerCase().includes(q)) ||
        (s.faculty_department && s.faculty_department.toLowerCase().includes(q)) ||
        s.title.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const orgCount = supervisorsList.filter((s) => s.type === "organization").length;
  const uniCount = supervisorsList.filter((s) => s.type === "university").length;
  const verificationRequests = props.verificationRequests ?? [];
  const affiliations = supervisorType === "organization"
    ? props.organizations ?? []
    : props.universities ?? [];

  const reviewVerificationRequest = (id: number, status: "approved" | "rejected") => {
    router.patch(
      `/host-supervisor-verification-requests/${id}`,
      { status },
      {
        preserveScroll: true,
        onSuccess: () =>
          toast.success(
            status === "approved"
              ? "Supervisor verified and account created"
              : "Supervisor verification rejected",
          ),
        onError: (errors) =>
          toast.error(
            Object.values(errors).join(" ") || "Could not update the supervisor verification request",
          ),
      },
    );
  };

  return (
    <div className="space-y-6 antialiased">
      <div className="flex flex-col gap-4 border-b border-border/50 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Student Host Organizations
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Supervisor Accounts
          </h1>
        </div>

        <Button
          onClick={() => {
            setEditingSupervisorId(null);
            setSupervisorType("organization");
            setTitle("Host Field Supervisor");
            setOrgOrUni(props.organizations?.[0]?.name ?? "");
            setDeptOrFaculty("");
            setCreateOpen(true);
          }}
          size="sm"
          className="rounded-lg font-medium text-xs h-9 shrink-0"
        >
          <UserPlus className="mr-1.5 size-4" />
          Create Supervisor Account
        </Button>
      </div>

      {/* ── Summary Metrics ── */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Total Supervisors" value={supervisorsList.length} />
        <KpiCard label="Host Field Supervisors" value={orgCount} />
        <KpiCard label="University Supervisors" value={uniCount} />
      </div>

      {verificationRequests.length > 0 && (
        <Card className="border-border/80 shadow-card">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-base">Supervisor verification requests</CardTitle>
            <CardDescription>
              Review host supervisor details submitted by students in your university.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 p-5 pt-2 sm:grid-cols-2">
            {verificationRequests.map((request) => (
              <div
                key={request.id}
                className="space-y-3 rounded-lg border border-border/60 bg-background p-4"
              >
                <div>
                  <p className="font-semibold text-sm">
                    {request.supervisor_name} · {request.job_title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {request.prospective_company?.name ?? "Company unavailable"}
                  </p>
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>
                    Student: {request.student?.user?.name ?? "Student"}{" "}
                    {request.student?.student_number ? `(${request.student.student_number})` : ""}
                  </p>
                  <p>
                    {request.email} · {request.phone}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => reviewVerificationRequest(request.id, "rejected")}
                  >
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => reviewVerificationRequest(request.id, "approved")}
                  >
                    Verify supervisor
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Search & Filter Controls ── */}
      <Card className="shadow-card border-border/80">
        <CardHeader className="p-5 pb-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
              <Input
                placeholder="Search by name, company, or faculty..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <Button
                size="sm"
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
                className="h-8 text-xs"
              >
                All ({supervisorsList.length})
              </Button>
              <Button
                size="sm"
                variant={filter === "organization" ? "default" : "outline"}
                onClick={() => setFilter("organization")}
                className="h-8 text-xs"
              >
                <Building2 className="mr-1.5 size-3" />
                Host Org ({orgCount})
              </Button>
              <Button
                size="sm"
                variant={filter === "university" ? "default" : "outline"}
                onClick={() => setFilter("university")}
                className="h-8 text-xs"
              >
                <GraduationCap className="mr-1.5 size-3" />
                University ({uniCount})
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-2">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((sup) => {
              const isOrg = sup.type === "organization";
              return (
                <Card
                  key={sup.id}
                  className="border-border/60 shadow-none transition-colors flex flex-col justify-between"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-9.5 rounded-lg">
                          <AvatarFallback className="rounded-lg bg-muted text-foreground text-xs font-semibold">
                            {sup.full_name
                              .split(" ")
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-sm text-foreground leading-tight">
                            {sup.full_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                            {sup.title}
                          </p>
                        </div>
                      </div>

                      <Badge variant="secondary" className="text-[10px] font-medium shrink-0">
                        {isOrg ? "Host Org" : "University"}
                      </Badge>
                    </div>

                    <div className="space-y-1 text-xs text-muted-foreground pt-1.5 border-t border-border/50">
                      <p className="text-foreground/90 font-medium line-clamp-1">
                        {isOrg ? sup.organization_name : sup.university_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {sup.faculty_department || "Department not specified"}
                      </p>
                    </div>

                    <div className="space-y-1 text-[11px] font-mono text-muted-foreground">
                      <p className="flex items-center gap-1.5">
                        <Mail className="size-3 text-muted-foreground shrink-0" />
                        <span className="truncate">{sup.email}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="size-3 text-muted-foreground shrink-0" />
                        <span>{sup.phone}</span>
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[11px] text-muted-foreground block">
                          {isOrg ? "Bound Interns:" : "Assigned Candidates:"}
                        </span>
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          {sup.assigned_student_ids.length > 0
                            ? `${sup.assigned_student_ids.length} student${sup.assigned_student_ids.length > 1 ? "s" : ""}`
                            : "Unassigned"}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1">
                        {isOrg && !serverBacked && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedSupervisorCreds(sup)}
                            className="h-7 text-[11px] px-2"
                          >
                            <KeyRound className="mr-1 size-3" /> OTP Link
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditSupervisor(sup)}
                          title="Edit Supervisor"
                          className="h-7 w-7 p-0"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingSupervisor(sup)}
                          title="Delete Supervisor"
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <EmptyState
              icon={Users}
              title="No Supervisors Found"
              description="No supervisors match your current filter. Create an account for a host-organization field supervisor or a university supervisor."
              actionLabel="Create Supervisor Account"
              onAction={() => {
                setEditingSupervisorId(null);
                setSupervisorType("organization");
                setTitle("Host Field Supervisor");
                setOrgOrUni(props.organizations?.[0]?.name ?? "");
                setDeptOrFaculty("");
                setCreateOpen(true);
              }}
            />
          )}
        </CardContent>
      </Card>

      {/* Yes / No Confirmation Dialog for Deleting a Supervisor */}
      <ConfirmDialog
        open={Boolean(deletingSupervisor)}
        onOpenChange={(open) => {
          if (!open) setDeletingSupervisor(null);
        }}
        title="Delete Supervisor Account?"
        description={
          deletingSupervisor ? (
            <>
              Are you sure you want to permanently remove{" "}
              <strong>{deletingSupervisor.full_name}</strong> ({deletingSupervisor.email}) from the
              institutional supervisor directory?
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Yes, Delete Supervisor"
        cancelLabel="No, Keep Account"
        variant="destructive"
        onConfirm={() => {
          if (deletingSupervisor) {
            deleteSupervisor(deletingSupervisor.id);
            setSupervisorsList(getStoredSupervisors());

            if (!isNaN(Number(deletingSupervisor.id))) {
              router.delete(`/supervisors/${deletingSupervisor.id}`, {
                preserveScroll: true,
                onError: () => toast.error("Could not delete supervisor from server"),
              });
            }

            toast.success(`Removed ${deletingSupervisor.full_name}`);
            setDeletingSupervisor(null);
          }
        }}
      />

      {/* ── View Supervisor Credentials Modal ── */}
      <Dialog
        open={!!selectedSupervisorCreds}
        onOpenChange={(open) => !open && setSelectedSupervisorCreds(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-primary" />
              University-Dispatched Supervisor Credentials
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Pre-provisioned host organization logins issued by the University of Nairobi.
            </DialogDescription>
          </DialogHeader>

          {selectedSupervisorCreds && (
            <div className="space-y-3.5 py-2 text-xs">
              <div className="rounded-lg bg-muted/50 p-3 space-y-1.5 border border-border/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Host Field Supervisor:</span>
                  <span className="font-bold text-foreground">
                    {selectedSupervisorCreds.full_name}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Host Organization:</span>
                  <span className="font-semibold text-foreground">
                    {selectedSupervisorCreds.organization_name}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Department:</span>
                  <span>{selectedSupervisorCreds.faculty_department || "Not specified"}</span>
                </div>
              </div>

              <div className="space-y-2 border rounded-lg p-3 bg-card border-border">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-foreground">
                    Authentication Record
                  </span>
                  <Badge
                    variant="outline"
                    className="border-emerald-300 text-emerald-700 bg-emerald-50 text-[10px]"
                  >
                    Pre-Provisioned • Active
                  </Badge>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">
                    Corporate Login Email:
                  </span>
                  <span className="font-mono font-medium text-primary">
                    {selectedSupervisorCreds.email}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">
                    Dispatched Initial Token:
                  </span>
                  <span className="font-mono text-muted-foreground">Attach2026!TechCorp#Kenya</span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 text-[11px] text-muted-foreground leading-relaxed flex items-start gap-2">
                <Lock className="size-4 text-primary shrink-0 mt-0.5" />
                <span>
                  <strong>Student-Bound Access:</strong> When this supervisor logs in, their dashboard
                  and review queue are strictly scoped to their assigned student interns (
                  <strong>
                    {selectedSupervisorCreds.assigned_student_ids.length > 0
                      ? "Alice Wanjiku & Kevin Kiprono"
                      : "Pending placement pairing"}
                  </strong>
                  ). Self-registration is restricted.
                </span>
              </div>

              <DialogFooter className="pt-2 flex-col sm:flex-row gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const otpLink = `${window.location.origin}/mentor-onboard?student=Alice+Wanjiku&reg=CS/2021/0042&company=${encodeURIComponent(selectedSupervisorCreds.organization_name || "TechCorp Solutions")}&mentor=${encodeURIComponent(selectedSupervisorCreds.full_name)}&email=${encodeURIComponent(selectedSupervisorCreds.email)}&otp=OTP-849201`;
                    navigator.clipboard?.writeText(otpLink);
                    toast.success("Special Host Field Supervisor OTP Onboarding Link copied!");
                  }}
                  className="flex-1 text-xs font-semibold"
                >
                  <Copy className="mr-1.5 size-3.5" />
                  Copy OTP Link
                </Button>
                <Button asChild size="sm" className="flex-1 text-xs font-semibold">
                  <Link
                    href={`/mentor-onboard?student=Alice+Wanjiku&reg=CS/2021/0042&company=${encodeURIComponent(selectedSupervisorCreds.organization_name || "TechCorp Solutions")}&mentor=${encodeURIComponent(selectedSupervisorCreds.full_name)}&email=${encodeURIComponent(selectedSupervisorCreds.email)}&otp=OTP-849201`}
                  >
                    <span>Open Host Field Supervisor OTP Link</span>
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Create Supervisor Dialog ── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="size-5 text-primary" />
              {editingSupervisorId
                ? `Update ${supervisorType === "university" ? "University" : "Field"} Supervisor`
                : `Create ${supervisorType === "university" ? "University" : "Field"} Supervisor`}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              University supervisors are linked to a university and can be assigned to placements separately from host-organization field supervisors.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Supervisor Type *</Label>
              <Select
                value={supervisorType}
                disabled={!!editingSupervisorId}
                onValueChange={(value: SupervisorType) => {
                  setSupervisorType(value);
                  setOrgOrUni("");
                  setTitle(value === "university" ? "University Supervisor" : "Host Field Supervisor");
                  setDeptOrFaculty("");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select supervisor type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="organization">Host organization field supervisor</SelectItem>
                  <SelectItem value="university">University supervisor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                {supervisorType === "university" ? "University *" : "Host Organization *"}
              </Label>
              <Select
                value={orgOrUni}
                disabled={!!editingSupervisorId}
                onValueChange={setOrgOrUni}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder={`Select ${supervisorType === "university" ? "university" : "organization"}`} />
                </SelectTrigger>
                <SelectContent>
                  {affiliations.map((item: any) => (
                    <SelectItem key={item.id} value={item.name}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Full Name *</Label>
              <Input
                placeholder="e.g. Eng. Kevin Otieno"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Official Email *</Label>
                <Input
                  type="email"
                  placeholder="supervisor@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Phone Number</Label>
                <Input
                  placeholder="+254 700 000 000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Job Title *</Label>
              <Input
                placeholder={supervisorType === "university" ? "e.g. Academic Supervisor" : "e.g. Host Field Supervisor"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                {supervisorType === "university" ? "Faculty / Department" : "Department / Unit"}
              </Label>
              <Input
                placeholder={
                  supervisorType === "university"
                    ? "e.g. School of Computing"
                    : "e.g. Engineering or Operations"
                }
                value={deptOrFaculty}
                onChange={(e) => setDeptOrFaculty(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm">
                {editingSupervisorId ? "Save Supervisor" : "Create Supervisor Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
