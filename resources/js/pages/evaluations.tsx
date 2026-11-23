import { useState, useEffect } from "react";
import { router, usePage } from "@inertiajs/react";
import { Award, CheckCircle2, FileCheck, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { useAppUser } from "@/lib/app-user";
import {
  getStoredEvaluations,
  saveStoredEvaluations,
  type MockEvaluation,
} from "@/lib/mock-data";

export default function EvaluationsPage() {
  const { name } = useAppUser();
  const { props } = usePage<{ evaluations?: any[]; cohort?: any[] }>();
  const [evalList, setEvalList] = useState<MockEvaluation[]>(() => {
    if (props.evaluations && props.evaluations.length > 0) {
      return props.evaluations.map((ev: any) => ({
        id: String(ev.id),
        student_id: String(ev.student_id),
        supervisor_id: String(ev.supervisor_id ?? "supervisor-1"),
        internship_id: String(ev.placement_id ?? "intern-1"),
        evaluation_date: ev.created_at ? String(ev.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10),
        period: ev.period,
        ratings: {
          technical: Number(ev.technical),
          punctuality: Number(ev.punctuality),
          communication: Number(ev.communication),
          problem_solving: Number(ev.problem_solving),
        },
        overall_score: Number(ev.score),
        grade: ev.grade,
        recommendation: ev.recommendation,
        comments: ev.comments,
        supervisor_name: ev.supervisor?.user?.name || name || "James Otieno",
      }));
    }
    return getStoredEvaluations();
  });
  const [evalOpen, setEvalOpen] = useState(false);
  const [editingEvalId, setEditingEvalId] = useState<string | null>(null);
  const [deletingEval, setDeletingEval] = useState<MockEvaluation | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  useEffect(() => {
    if (props.evaluations && props.evaluations.length > 0) {
      const serverEvals: MockEvaluation[] = props.evaluations.map((ev: any) => ({
        id: String(ev.id),
        student_id: String(ev.student_id),
        supervisor_id: String(ev.supervisor_id ?? "supervisor-1"),
        internship_id: String(ev.placement_id ?? "intern-1"),
        evaluation_date: ev.created_at ? String(ev.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10),
        period: ev.period,
        ratings: {
          technical: Number(ev.technical),
          punctuality: Number(ev.punctuality),
          communication: Number(ev.communication),
          problem_solving: Number(ev.problem_solving),
        },
        overall_score: Number(ev.score),
        grade: ev.grade,
        recommendation: ev.recommendation,
        comments: ev.comments,
        supervisor_name: ev.supervisor?.user?.name || name || "James Otieno",
      }));
      setEvalList(serverEvals);
    }
  }, [props.evaluations, name]);

  const universityCohort = props.cohort && props.cohort.length > 0 ? props.cohort : [
    { studentId: "student-1", name: "Alice Wanjiku", regNo: "CS/2021/0042", company: "TechCorp" },
    { studentId: "student-2", name: "Brian Mwangi", regNo: "CS/2021/0088", company: "Safaricom" },
    { studentId: "student-3", name: "Carol Achieng", regNo: "CS/2021/0015", company: "KCB" },
    { studentId: "student-4", name: "Kevin Kiprono", regNo: "CS/2021/0104", company: "TechCorp" },
  ];

  // Form state
  const [studentId, setStudentId] = useState(() => universityCohort[0]?.studentId || "student-1");
  const [period, setPeriod] = useState<"Mid-Term" | "Final Assessment">("Mid-Term");
  const [technical, setTechnical] = useState("5");
  const [punctuality, setPunctuality] = useState("5");
  const [communication, setCommunication] = useState("4");
  const [problemSolving, setProblemSolving] = useState("5");
  const [recommendation, setRecommendation] = useState<
    "full_time_offer" | "commendation" | "satisfactory" | "needs_improvement"
  >("full_time_offer");
  const [comments, setComments] = useState("");

  const openEditEval = (ev: MockEvaluation) => {
    setEditingEvalId(ev.id);
    setStudentId(ev.student_id);
    setPeriod(ev.period);
    setTechnical(String(ev.ratings.technical));
    setPunctuality(String(ev.ratings.punctuality));
    setCommunication(String(ev.ratings.communication));
    setProblemSolving(String(ev.ratings.problem_solving));
    setRecommendation(ev.recommendation);
    setComments(ev.comments);
    setEvalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comments.trim()) {
      toast.warning("Supervisor feedback & comments are required before submitting an evaluation.");
      return;
    }
    setConfirmSubmitOpen(true);
  };

  const executeSaveEvaluation = () => {
    const t = Number(technical);
    const p = Number(punctuality);
    const c = Number(communication);
    const ps = Number(problemSolving);
    const score = Number(((t + p + c + ps) / 4).toFixed(1));

    let letter = "A (Distinction)";
    if (score < 3.0) letter = "C (Pass)";
    else if (score < 4.0) letter = "B (Credit)";
    else if (score < 4.5) letter = "B+ (Very Good)";

    const targetStudent = universityCohort.find((s: any) => String(s.studentId) === String(studentId));

    const backendPayload = {
      student_id: studentId,
      period,
      technical: t,
      punctuality: p,
      communication: c,
      problem_solving: ps,
      recommendation,
      comments: comments || "Student demonstrated exemplary performance and commitment.",
    };

    if (editingEvalId) {
      const updated = evalList.map((item) =>
        item.id === editingEvalId
          ? {
              ...item,
              student_id: studentId,
              period,
              ratings: { technical: t, punctuality: p, communication: c, problem_solving: ps },
              overall_score: score,
              grade: letter,
              recommendation,
              comments: comments || item.comments,
            }
          : item,
      );
      setEvalList(updated);
      saveStoredEvaluations(updated);

      if (!isNaN(Number(editingEvalId))) {
        router.put(`/evaluations/${editingEvalId}`, backendPayload, {
          preserveScroll: true,
          onError: () => toast.error("Could not sync evaluation update to server"),
        });
      }

      setEditingEvalId(null);
      setConfirmSubmitOpen(false);
      setEvalOpen(false);
      toast.success("Evaluation updated");
      return;
    }

    const newEval: MockEvaluation = {
      id: `eval-${Date.now()}`,
      student_id: studentId,
      supervisor_id: "supervisor-1",
      internship_id: "intern-1",
      evaluation_date: new Date().toISOString().slice(0, 10),
      period,
      ratings: {
        technical: t,
        punctuality: p,
        communication: c,
        problem_solving: ps,
      },
      overall_score: score,
      grade: letter,
      recommendation,
      comments: comments || "Student demonstrated exemplary performance and commitment.",
      supervisor_name: name || "James Otieno",
    };

    const updated = [newEval, ...evalList];
    setEvalList(updated);
    saveStoredEvaluations(updated);

    router.post("/evaluations", backendPayload, {
      preserveScroll: true,
      onError: () => toast.error("Could not sync evaluation to server"),
    });

    setConfirmSubmitOpen(false);
    setEvalOpen(false);
    toast.success("Performance evaluation recorded!", {
      description: `${period} grade of ${letter} signed off for ${targetStudent?.name ?? "student"}.`,
    });
  };

  return (
    <div className="space-y-6 antialiased">
      {/* ── High-Contrast Page Banner Card (Clean, Readable, No Eye-Straining Gradient) ── */}
      <Card className="rounded-xl border border-border/60 bg-card">
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-xs font-semibold">
                Academic &amp; Field Rubrics
              </Badge>
              <span className="text-xs text-muted-foreground">
                Standardized Evaluation System
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Performance Evaluations &amp; Grading
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Conduct verified mid-term reviews and final exit assessments with comprehensive technical and behavioral grading rubrics.
            </p>
          </div>

          <Button
            onClick={() => {
              setEditingEvalId(null);
              setEvalOpen(true);
            }}
            size="sm"
            className="rounded-lg font-semibold text-xs h-9 shrink-0 gap-1.5"
          >
            <Award className="size-4" />
            Conduct New Evaluation
          </Button>
        </CardContent>
      </Card>

      {/* ── Metrics ── */}
      <div className="grid gap-3 sm:grid-cols-4">
        <KpiCard
          label="Total Evaluations"
          value={evalList.length}
          meta="Signed assessments"
        />
        <KpiCard
          label="Average Score"
          value="4.8"
          unit="/ 5.0"
          meta="Distinction tier"
        />
        <KpiCard
          label="Job Endorsements"
          value={evalList.filter((e) => e.recommendation === "full_time_offer").length}
          meta="Full-time recommended"
        />
        <KpiCard
          label="Defense Ready"
          value="3 of 4"
          meta="Clearance unlocked"
        />
      </div>

      {/* ── Evaluations Table ── */}
      <Card className="shadow-card border-border/80">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Official Assessment Records</CardTitle>
          <CardDescription>
            Historical mid-term and final performance rubrics certified by appointed supervisors
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Assessment Period</TableHead>
                <TableHead>Evaluator</TableHead>
                <TableHead>Rubric Ratings</TableHead>
                <TableHead>Grade & Score</TableHead>
                <TableHead>Recommendation</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {evalList.map((item) => {
                const s = universityCohort.find((c) => c.studentId === item.student_id);
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-semibold text-foreground">
                      <div>
                        <p>{s?.name ?? "Alice Wanjiku"}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {s?.regNo ?? "CS/2021/0042"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-semibold">
                        {item.period}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.supervisor_name}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      Tech: {item.ratings.technical}/5 • Punct: {item.ratings.punctuality}/5
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-semibold text-xs text-foreground">{item.grade}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {item.overall_score} / 5.0
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.recommendation === "full_time_offer"
                            ? "default"
                            : item.recommendation === "commendation"
                              ? "secondary"
                              : "outline"
                        }
                        className="text-xs capitalize"
                      >
                        {item.recommendation.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {item.evaluation_date}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditEval(item)}
                          className="h-7 w-7 p-0"
                          title="Edit Evaluation"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingEval(item)}
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                          title="Delete Evaluation"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {evalList.length === 0 && (
            <EmptyState
              icon={Award}
              title="No Performance Evaluations Recorded Yet"
              description="Click 'Conduct New Evaluation' to grade an assigned student's technical skills, workplace conduct, and attendance."
              actionLabel="Conduct New Evaluation"
              onAction={() => {
                setEditingEvalId(null);
                setEvalOpen(true);
              }}
            />
          )}
        </CardContent>
      </Card>

      {/* Yes / No Confirmation Dialogs for Submitting & Deleting Evaluations */}
      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title={editingEvalId ? "Save Changes to Grading Form?" : "Submit Official Student Grading Form?"}
        description="Are you sure you want to record and sign off on this student performance grade? It will be added to the student's accreditation dossier."
        confirmLabel="Yes, Sign & Save Grade"
        cancelLabel="No, Review Scores"
        onConfirm={executeSaveEvaluation}
      />

      <ConfirmDialog
        open={Boolean(deletingEval)}
        onOpenChange={(open) => {
          if (!open) setDeletingEval(null);
        }}
        title="Delete Evaluation Record?"
        description="Are you sure you want to permanently delete this performance evaluation record?"
        confirmLabel="Yes, Delete Record"
        cancelLabel="No, Keep Record"
        variant="destructive"
        onConfirm={() => {
          if (deletingEval) {
            const updated = evalList.filter((e) => e.id !== deletingEval.id);
            setEvalList(updated);
            saveStoredEvaluations(updated);

            if (!isNaN(Number(deletingEval.id))) {
              router.delete(`/evaluations/${deletingEval.id}`, {
                preserveScroll: true,
                onError: () => toast.error("Could not delete evaluation from server"),
              });
            }

            setDeletingEval(null);
            toast.success("Evaluation deleted");
          }
        }}
      />

      {/* ── Conduct Evaluation Dialog ── */}
      <Dialog open={evalOpen} onOpenChange={setEvalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Award className="size-5 text-primary" />
              Conduct Performance Evaluation
            </DialogTitle>
            <DialogDescription>
              Complete the standardized attachment assessment rubric. Grades are permanently
              recorded in the accreditation dossier.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Candidate *</Label>
                <Select value={studentId} onValueChange={setStudentId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {universityCohort.map((s) => (
                      <SelectItem key={s.studentId} value={s.studentId}>
                        {s.name} ({s.regNo})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Period *</Label>
                <Select
                  value={period}
                  onValueChange={(v: string) => setPeriod(v as "Mid-Term" | "Final Assessment")}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Mid-Term">Mid-Term Assessment</SelectItem>
                    <SelectItem value="Final Assessment">Final Assessment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-border/50">
              <Label className="text-xs font-semibold">Competency Rubric (1 - 5 Stars):</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground block">
                    Technical Skills & Output
                  </span>
                  <Select value={technical} onValueChange={setTechnical}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 - Exceptional (Distinction)</SelectItem>
                      <SelectItem value="4">4 - Very Good</SelectItem>
                      <SelectItem value="3">3 - Satisfactory</SelectItem>
                      <SelectItem value="2">2 - Needs Guidance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground block">
                    Punctuality & Attendance
                  </span>
                  <Select value={punctuality} onValueChange={setPunctuality}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 - Always On Time</SelectItem>
                      <SelectItem value="4">4 - Reliable</SelectItem>
                      <SelectItem value="3">3 - Acceptable</SelectItem>
                      <SelectItem value="2">2 - Irregular</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground block">
                    Communication & Teamwork
                  </span>
                  <Select value={communication} onValueChange={setCommunication}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 - Excellent Collaborator</SelectItem>
                      <SelectItem value="4">4 - Good Communicator</SelectItem>
                      <SelectItem value="3">3 - Adequate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground block">
                    Problem Solving & Initiative
                  </span>
                  <Select value={problemSolving} onValueChange={setProblemSolving}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 - Highly Self-Directed</SelectItem>
                      <SelectItem value="4">4 - Solves Challenges</SelectItem>
                      <SelectItem value="3">3 - Capable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Official Recommendation *</Label>
              <Select
                value={recommendation}
                onValueChange={(v: string) =>
                  setRecommendation(
                    v as "full_time_offer" | "commendation" | "satisfactory" | "needs_improvement",
                  )
                }
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time_offer">Full-Time Conversion Offer</SelectItem>
                  <SelectItem value="commendation">Faculty Commendation</SelectItem>
                  <SelectItem value="satisfactory">Satisfactory Completion</SelectItem>
                  <SelectItem value="needs_improvement">Requires Additional Weeks</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Supervisor Feedback & Comments</Label>
              <Textarea
                placeholder="Provide detailed feedback on student strengths and areas of growth..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="h-20 text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEvalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Submit & Sign Evaluation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
