import { useEffect, useState } from "react";
import { useForm } from "@inertiajs/react";
import {
  Building2,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Plus,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ProspectiveCompany = {
  id: number;
  name: string;
  industry: string;
  city: string | null;
};

export type ConfirmedPlacement = {
  id: number;
  prospective_company_id: number;
  start_date: string;
  end_date: string;
  status: string;
  student_confirmed_at: string | null;
  prospective_company: { name: string } | null;
};

export type SupervisorVerificationRequest = {
  id: number;
  prospective_company_id: number;
  supervisor_name: string;
  job_title: string;
  email: string;
  phone: string;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  prospective_company: { name: string } | null;
};

type StudentPlacementJourneyProps = {
  studentId: number | null;
  studentName: string;
  studentNumber: string | null;
  universityName: string | null;
  prospectiveCompanies: ProspectiveCompany[];
  confirmedPlacement: ConfirmedPlacement | null;
  supervisorVerificationRequest: SupervisorVerificationRequest | null;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

export function StudentPlacementJourney({
  studentId,
  studentName,
  studentNumber,
  universityName,
  prospectiveCompanies,
  confirmedPlacement,
  supervisorVerificationRequest,
}: StudentPlacementJourneyProps) {
  const [activeStageTab, setActiveStageTab] = useState<1 | 2 | 3 | 4>(1);
  const companyForm = useForm({ name: "", industry: "", city: "" });
  const supervisorForm = useForm({
    prospective_company_id: "",
    name: "",
    job_title: "",
    email: "",
    phone: "",
  });
  const confirmationForm = useForm({
    position: "",
    start_date: new Date().toISOString().slice(0, 10),
    days_per_week: 5,
    duration_months: 3,
    acceptance_letter: null as File | null,
  });
  const [selectedAcceptedCompanyId, setSelectedAcceptedCompanyId] = useState("");
  const [confirmUploadDialog, setConfirmUploadDialog] = useState(false);
  const [confirmMentorDialog, setConfirmMentorDialog] = useState(false);

  useEffect(() => {
    if (
      !selectedAcceptedCompanyId ||
      !prospectiveCompanies.some((company) => String(company.id) === selectedAcceptedCompanyId)
    ) {
      setSelectedAcceptedCompanyId(String(prospectiveCompanies[0]?.id ?? ""));
    }
  }, [prospectiveCompanies, selectedAcceptedCompanyId]);

  const confirmedCompanyId = String(confirmedPlacement?.prospective_company_id ?? "");
  const confirmedCompany = prospectiveCompanies.find(
    (company) => String(company.id) === confirmedCompanyId,
  );
  const requestForConfirmedCompany =
    supervisorVerificationRequest?.prospective_company_id === Number(confirmedCompanyId)
      ? supervisorVerificationRequest
      : null;

  function handleAddProspectiveCompany(e: React.FormEvent) {
    e.preventDefault();
    companyForm.post("/student/prospective-companies", {
      preserveScroll: true,
      onSuccess: () => {
        companyForm.reset();
        toast.success("Company added to your placement shortlist");
      },
      onError: (errors) => {
        toast.error(Object.values(errors).join(" ") || "Could not add this company.");
      },
    });
  }

  function printUniversityDocument(docType: "placement_letter" | "testimonial") {
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Allow pop-ups to view or print your official university document.");
      return;
    }
    const title =
      docType === "placement_letter"
        ? "OFFICIAL INTRODUCTORY PLACEMENT LETTER"
        : "ACADEMIC TESTIMONIAL & GOOD STANDING CERTIFICATE";
    const companiesList = prospectiveCompanies
      .map((company) => escapeHtml(company.name))
      .join(", ");
    const safeStudentName = escapeHtml(studentName);
    const safeStudentNumber = escapeHtml(studentNumber || "Not provided");
    const safeUniversityName = escapeHtml(universityName || "University");
    w.document.write(`<html><head><title>${title}</title></head>
      <body style="font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.6;color:#111">
        <div style="border-bottom:2px solid #18221B;padding-bottom:16px;margin-bottom:24px">
          <h2 style="margin:0;color:#18221B">${safeUniversityName}</h2>
          <p style="margin:4px 0 0;font-size:13px;color:#555">Industrial Training Office</p>
        </div>
        <h3 style="text-decoration:underline">${title}</h3>
        <p><strong>Student Candidate:</strong> ${safeStudentName} (Student ID: ${safeStudentNumber})</p>
        <p><strong>Prospective Host Organizations:</strong> ${companiesList || "None submitted"}</p>
        <p>To Whom It May Concern,</p>
        <p>This is to certify that <strong>${safeStudentName}</strong> is a registered student of ${safeUniversityName} seeking a supervised industrial attachment. We kindly request your organization to consider the student for an internship placement.</p>
        <p style="margin-top:40px">Signed:<br/><strong>University Industrial Training Office</strong></p>
      </body></html>`);
    w.document.close();
    w.focus();
    w.print();
  }

  function executeConfirmCompanyUpload() {
    const selectedCompany = prospectiveCompanies.find(
      (company) => String(company.id) === selectedAcceptedCompanyId,
    );
    if (!selectedCompany || !confirmationForm.data.acceptance_letter) {
      toast.error("Select your accepted company and attach its confirmation letter.");
      return;
    }

    confirmationForm.transform((data) => ({
      ...data,
      prospective_company_id: selectedCompany.id,
    }));
    confirmationForm.post("/student/placement-confirmation", {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        confirmationForm.reset();
        setConfirmUploadDialog(false);
        setActiveStageTab(4);
        toast.success("Confirmed placement added to your University Admin's accreditation queue");
      },
      onError: (errors) => {
        toast.error(Object.values(errors).join(" ") || "Could not confirm this placement.");
      },
    });
  }

  function executeSubmitMentorForVerification() {
    if (!confirmedCompany || !confirmedPlacement) {
      toast.error(
        "Confirm your accepted company and submit its placement before submitting a supervisor.",
      );
      return;
    }

    supervisorForm.transform((data) => ({
      ...data,
      prospective_company_id: confirmedPlacement.prospective_company_id,
    }));
    supervisorForm.post("/student/host-supervisor-verification", {
      preserveScroll: true,
      onSuccess: () => {
        setConfirmMentorDialog(false);
        toast.success("Supervisor details sent to your University Admin for verification");
      },
      onError: (errors) => {
        toast.error(Object.values(errors).join(" ") || "Could not submit supervisor details.");
      },
    });
  }

  const approvedRequest = requestForConfirmedCompany?.status === "approved";

  const steps = [
    {
      num: 1 as const,
      title: "1. Submit Hopeful Companies",
      done: prospectiveCompanies.length > 0,
    },
    {
      num: 2 as const,
      title: "2. Placement Letter & Testimonial",
      done: prospectiveCompanies.length > 0,
    },
    {
      num: 3 as const,
      title: "3. Upload Acceptance Letter",
      done: Boolean(confirmedPlacement),
    },
    {
      num: 4 as const,
      title: "4. Host Supervisor Verification",
      done: approvedRequest,
    },
  ];

  return (
    <Card className="rounded-xl border border-border/60 bg-card">
      <CardHeader className="p-5 pb-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-base font-semibold">Internship Placement Journey</CardTitle>
            <CardDescription>
              Add your own prospective companies, then submit your host supervisor for University
              Admin verification.
            </CardDescription>
          </div>
          <Badge variant="secondary" className="w-fit text-xs">
            {approvedRequest ? "Supervisor Verified" : `Step ${activeStageTab} of 4`}
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((step) => {
            const active = activeStageTab === step.num;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveStageTab(step.num)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? "border-foreground bg-foreground text-background"
                    : step.done
                      ? "border-border/70 bg-muted/50 text-foreground hover:bg-muted"
                      : "border-border/50 bg-background text-muted-foreground hover:bg-muted/30"
                }`}
              >
                <span className="truncate">{step.title}</span>
                {step.done && (
                  <CheckCircle2
                    className={`size-3.5 shrink-0 ${
                      active ? "text-primary" : "text-[#589E10] dark:text-primary"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="p-5 pt-2">
        {studentId === null && (
          <Alert variant="destructive">
            <AlertTitle>Student profile unavailable</AlertTitle>
            <AlertDescription>
              Your account is not linked to a student profile. Contact your University Admin.
            </AlertDescription>
          </Alert>
        )}

        {studentId !== null && activeStageTab === 1 && (
          <div className="space-y-4">
            <Alert className="border-border/60 bg-muted/30">
              <Building2 className="size-4" />
              <AlertTitle className="text-xs font-semibold">
                Step 1: Add your prospective host companies
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                These choices are saved to your student account and are not shared with other
                students.
              </AlertDescription>
            </Alert>

            {prospectiveCompanies.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {prospectiveCompanies.map((company, index) => (
                  <div
                    key={company.id}
                    className="space-y-1 rounded-lg border border-border/60 bg-background/60 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-foreground">{company.name}</span>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        Choice #{index + 1}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {company.industry}
                      {company.city ? ` · ${company.city}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                You have not added any prospective companies yet.
              </p>
            )}

            <form onSubmit={handleAddProspectiveCompany} className="grid gap-2.5 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Input
                  placeholder="Company name"
                  value={companyForm.data.name}
                  onChange={(event) => companyForm.setData("name", event.target.value)}
                  className="h-9 text-xs"
                  maxLength={255}
                  required
                />
                {companyForm.errors.name && (
                  <p className="mt-1 text-xs text-destructive">{companyForm.errors.name}</p>
                )}
              </div>
              <div>
                <Input
                  placeholder="Industry / sector"
                  value={companyForm.data.industry}
                  onChange={(event) => companyForm.setData("industry", event.target.value)}
                  className="h-9 text-xs"
                  maxLength={255}
                  required
                />
                {companyForm.errors.industry && (
                  <p className="mt-1 text-xs text-destructive">{companyForm.errors.industry}</p>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="City (optional)"
                  value={companyForm.data.city}
                  onChange={(event) => companyForm.setData("city", event.target.value)}
                  className="h-9 min-w-0 text-xs"
                  maxLength={255}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={companyForm.processing}
                  className="h-9 shrink-0 gap-1.5 text-xs font-medium"
                >
                  <Plus className="size-3.5" />
                  Add
                </Button>
              </div>
            </form>
          </div>
        )}

        {studentId !== null && activeStageTab === 2 && (
          <div className="space-y-4">
            <Alert className="border-border/60 bg-muted/30">
              <FileText className="size-4" />
              <AlertTitle className="text-xs font-semibold">
                Step 2: Placement letter and testimonial
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                Download or print the university documents to present to your prospective companies.
                The documents use your profile and your own company list.
              </AlertDescription>
            </Alert>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 p-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">
                    Introductory Placement Letter
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    University introduction addressed to prospective employers
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={prospectiveCompanies.length === 0}
                  onClick={() => printUniversityDocument("placement_letter")}
                  className="h-8 shrink-0 gap-1.5 text-xs font-medium"
                >
                  <Download className="size-3.5" />
                  Download
                </Button>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 p-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">Academic Testimonial</p>
                  <p className="text-[11px] text-muted-foreground">
                    Student information and prospective host choices
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={prospectiveCompanies.length === 0}
                  onClick={() => printUniversityDocument("testimonial")}
                  className="h-8 shrink-0 gap-1.5 text-xs font-medium"
                >
                  <Download className="size-3.5" />
                  Download
                </Button>
              </div>
            </div>
            {prospectiveCompanies.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Add at least one company in Step 1 to generate these documents.
              </p>
            )}
          </div>
        )}

        {studentId !== null && activeStageTab === 3 && (
          <div className="space-y-4">
            <Alert className="border-border/60 bg-muted/30">
              <FileCheck2 className="size-4" />
              <AlertTitle className="text-xs font-semibold">
                Step 3: Confirm your accepted company
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                Choose the company that accepted you and select its confirmation letter before
                proceeding.
              </AlertDescription>
            </Alert>

            {confirmedPlacement ? (
              <Alert className="border-border/60 bg-muted/30">
                <CheckCircle2 className="size-4" />
                <AlertTitle className="text-xs font-semibold">
                  {confirmedCompany?.name ?? confirmedPlacement.prospective_company?.name} submitted
                  for placement accreditation
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground">
                  Your University Admin can review the acceptance letter and placement details.
                  Status: <strong className="capitalize">{confirmedPlacement.status}</strong>
                  {confirmedPlacement.student_confirmed_at
                    ? ` · Submitted ${new Date(confirmedPlacement.student_confirmed_at).toLocaleDateString()}`
                    : ""}
                </AlertDescription>
              </Alert>
            ) : prospectiveCompanies.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add your prospective company choices in Step 1 first.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Accepted company</Label>
                  <select
                    value={selectedAcceptedCompanyId}
                    onChange={(event) => setSelectedAcceptedCompanyId(event.target.value)}
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-xs shadow-2xs outline-none focus:ring-2 focus:ring-ring"
                  >
                    {prospectiveCompanies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Confirmation letter</Label>
                  <Input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={(event) =>
                      confirmationForm.setData("acceptance_letter", event.target.files?.[0] ?? null)
                    }
                    className="h-9 text-xs"
                    required
                  />
                  {confirmationForm.data.acceptance_letter && (
                    <p className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
                      <Check className="size-3.5 text-[#589E10] dark:text-primary" />
                      Selected:{" "}
                      <span className="font-mono text-foreground">
                        {confirmationForm.data.acceptance_letter.name}
                      </span>
                    </p>
                  )}
                  {confirmationForm.errors.acceptance_letter && (
                    <p className="text-xs text-destructive">
                      {confirmationForm.errors.acceptance_letter}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Placement role</Label>
                  <Input
                    value={confirmationForm.data.position}
                    onChange={(event) => confirmationForm.setData("position", event.target.value)}
                    placeholder="e.g. Software Engineering Intern"
                    maxLength={255}
                    className="h-9 text-xs"
                    required
                  />
                  {confirmationForm.errors.position && (
                    <p className="text-xs text-destructive">{confirmationForm.errors.position}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Placement start date</Label>
                  <Input
                    type="date"
                    value={confirmationForm.data.start_date}
                    onChange={(event) => confirmationForm.setData("start_date", event.target.value)}
                    className="h-9 text-xs"
                    required
                  />
                  {confirmationForm.errors.start_date && (
                    <p className="text-xs text-destructive">{confirmationForm.errors.start_date}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Duration (months)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={confirmationForm.data.duration_months}
                    onChange={(event) =>
                      confirmationForm.setData("duration_months", Number(event.target.value))
                    }
                    className="h-9 text-xs"
                    required
                  />
                  {confirmationForm.errors.duration_months && (
                    <p className="text-xs text-destructive">
                      {confirmationForm.errors.duration_months}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Days per week</Label>
                  <Input
                    type="number"
                    min={1}
                    max={7}
                    value={confirmationForm.data.days_per_week}
                    onChange={(event) =>
                      confirmationForm.setData("days_per_week", Number(event.target.value))
                    }
                    className="h-9 text-xs"
                    required
                  />
                  {confirmationForm.errors.days_per_week && (
                    <p className="text-xs text-destructive">
                      {confirmationForm.errors.days_per_week}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-muted-foreground">
                {confirmedPlacement
                  ? `Confirmed ${confirmedPlacement.student_confirmed_at ? new Date(confirmedPlacement.student_confirmed_at).toLocaleDateString() : ""}`
                  : "No company confirmed yet"}
              </span>
              {!confirmedPlacement && (
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    prospectiveCompanies.length === 0 ||
                    !selectedAcceptedCompanyId ||
                    confirmationForm.processing
                  }
                  onClick={() => {
                    if (!selectedAcceptedCompanyId || !confirmationForm.data.acceptance_letter) {
                      toast.warning("Select an accepted company and confirmation letter first.");
                      return;
                    }
                    setConfirmUploadDialog(true);
                  }}
                  className="h-8 gap-1.5 text-xs font-semibold"
                >
                  <Upload className="size-3.5" />
                  Confirm company
                </Button>
              )}
            </div>
          </div>
        )}

        {studentId !== null && activeStageTab === 4 && (
          <div className="space-y-4">
            <Alert className="border-border/60 bg-muted/30">
              <ShieldCheck className="size-4" />
              <AlertTitle className="text-xs font-semibold">
                Step 4: Submit host supervisor for verification
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                {confirmedCompany
                  ? `Submit the supervisor details for ${confirmedCompany.name}. Your University Admin will review the request.`
                  : "Confirm your accepted company in Step 3 before submitting supervisor details."}
              </AlertDescription>
            </Alert>

            {requestForConfirmedCompany && (
              <div className="space-y-1 rounded-lg border border-border/60 bg-muted/30 p-3 text-xs">
                <p className="font-medium">
                  Verification {requestForConfirmedCompany.status}
                  {requestForConfirmedCompany.prospective_company
                    ? ` · ${requestForConfirmedCompany.prospective_company.name}`
                    : ""}
                </p>
                {requestForConfirmedCompany.review_note && (
                  <p className="text-muted-foreground">{requestForConfirmedCompany.review_note}</p>
                )}
              </div>
            )}

            {!["pending", "approved"].includes(requestForConfirmedCompany?.status ?? "") && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Supervisor full name</Label>
                    <Input
                      value={supervisorForm.data.name}
                      onChange={(event) => supervisorForm.setData("name", event.target.value)}
                      placeholder="Full name"
                      maxLength={255}
                      className="h-9 text-xs"
                    />
                    {supervisorForm.errors.name && (
                      <p className="text-xs text-destructive">{supervisorForm.errors.name}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Job title</Label>
                    <Input
                      value={supervisorForm.data.job_title}
                      onChange={(event) => supervisorForm.setData("job_title", event.target.value)}
                      placeholder="Job title"
                      maxLength={255}
                      className="h-9 text-xs"
                    />
                    {supervisorForm.errors.job_title && (
                      <p className="text-xs text-destructive">{supervisorForm.errors.job_title}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Work email</Label>
                    <Input
                      type="email"
                      value={supervisorForm.data.email}
                      onChange={(event) => supervisorForm.setData("email", event.target.value)}
                      placeholder="name@company.com"
                      maxLength={255}
                      className="h-9 text-xs"
                    />
                    {supervisorForm.errors.email && (
                      <p className="text-xs text-destructive">{supervisorForm.errors.email}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Phone number</Label>
                    <Input
                      value={supervisorForm.data.phone}
                      onChange={(event) => supervisorForm.setData("phone", event.target.value)}
                      placeholder="Phone number"
                      maxLength={50}
                      className="h-9 text-xs"
                    />
                    {supervisorForm.errors.phone && (
                      <p className="text-xs text-destructive">{supervisorForm.errors.phone}</p>
                    )}
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={!confirmedCompany || !confirmedPlacement || supervisorForm.processing}
                    onClick={() => {
                      if (
                        !supervisorForm.data.name.trim() ||
                        !supervisorForm.data.job_title.trim() ||
                        !supervisorForm.data.email.trim() ||
                        !supervisorForm.data.phone.trim()
                      ) {
                        toast.warning("Complete all supervisor details before submitting.");
                        return;
                      }
                      setConfirmMentorDialog(true);
                    }}
                    className="h-8 gap-1.5 text-xs font-semibold"
                  >
                    <Send className="size-3.5" />
                    Send to University Admin
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirmUploadDialog}
        onOpenChange={setConfirmUploadDialog}
        title="Confirm accepted company?"
        description={
          <>
            Confirm{" "}
            <strong>
              {
                prospectiveCompanies.find(
                  (company) => String(company.id) === selectedAcceptedCompanyId,
                )?.name
              }
            </strong>{" "}
            as your accepted host company, upload{" "}
            <code className="text-foreground">{confirmationForm.data.acceptance_letter?.name}</code>
            , and add an active Placement record for University Admin tracking?
          </>
        }
        confirmLabel="Confirm company"
        cancelLabel="Review"
        onConfirm={executeConfirmCompanyUpload}
      />

      <ConfirmDialog
        open={confirmMentorDialog}
        onOpenChange={setConfirmMentorDialog}
        title="Send supervisor details for verification?"
        description={
          <>
            Send <strong>{supervisorForm.data.name}</strong> ({supervisorForm.data.email}) for
            University Admin verification at <strong>{confirmedCompany?.name}</strong>?
          </>
        }
        confirmLabel="Submit for verification"
        cancelLabel="Review details"
        onConfirm={executeSubmitMentorForVerification}
      />
    </Card>
  );
}
