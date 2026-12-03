import { useState } from "react";
import { router, useForm, usePage } from "@inertiajs/react";
import { BookOpen, GraduationCap, Pencil, Plus, Power } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type AcademicProgram = {
  id: number;
  name: string;
  code: string;
  award: string;
  duration_years: number;
  description: string | null;
  status: "active" | "inactive";
};

type AcademicDepartment = {
  id: number;
  name: string;
  code: string;
  description: string | null;
  status: "active" | "inactive";
  programs: AcademicProgram[];
};

export default function AcademicStructurePage() {
  const { props } = usePage<{ departments: AcademicDepartment[] }>();
  const departments = props.departments ?? [];
  const activeDepartments = departments.filter((department) => department.status === "active");
  const [editingDepartment, setEditingDepartment] = useState<AcademicDepartment | null>(null);
  const [editingProgram, setEditingProgram] = useState<AcademicProgram | null>(null);
  const [departmentToToggle, setDepartmentToToggle] = useState<AcademicDepartment | null>(null);
  const [programToToggle, setProgramToToggle] = useState<AcademicProgram | null>(null);

  const departmentForm = useForm({ name: "", code: "", description: "" });
  const programForm = useForm({
    department_id: activeDepartments[0]?.id.toString() ?? "",
    name: "",
    code: "",
    award: "Bachelor's Degree",
    duration_years: 4,
    description: "",
  });
  const departmentEditForm = useForm({ name: "", code: "", description: "" });
  const programEditForm = useForm({
    name: "",
    code: "",
    award: "",
    duration_years: 4,
    description: "",
  });

  function createDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    departmentForm.post("/departments", {
      preserveScroll: true,
      onSuccess: () => {
        departmentForm.reset();
        toast.success("Department created");
      },
      onError: () => toast.error("Check the department details and try again."),
    });
  }

  function createProgram(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    programForm.post("/programs", {
      preserveScroll: true,
      onSuccess: () => {
        programForm.reset();
        const nextActiveDepartment = activeDepartments[0]?.id.toString() ?? "";
        programForm.setData("department_id", nextActiveDepartment);
        programForm.setData("award", "Bachelor's Degree");
        programForm.setData("duration_years", 4);
        toast.success("Program created");
      },
      onError: () => toast.error("Check the program details and try again."),
    });
  }

  function openDepartmentEditor(department: AcademicDepartment) {
    setEditingDepartment(department);
    departmentEditForm.setData({
      name: department.name,
      code: department.code,
      description: department.description ?? "",
    });
  }

  function updateDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingDepartment) return;

    departmentEditForm.put(`/departments/${editingDepartment.id}`, {
      preserveScroll: true,
      onSuccess: () => {
        setEditingDepartment(null);
        toast.success("Department updated");
      },
      onError: () => toast.error("Check the department details and try again."),
    });
  }

  function openProgramEditor(program: AcademicProgram) {
    setEditingProgram(program);
    programEditForm.setData({
      name: program.name,
      code: program.code,
      award: program.award,
      duration_years: program.duration_years,
      description: program.description ?? "",
    });
  }

  function updateProgram(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingProgram) return;

    programEditForm.put(`/programs/${editingProgram.id}`, {
      preserveScroll: true,
      onSuccess: () => {
        setEditingProgram(null);
        toast.success("Program updated");
      },
      onError: () => toast.error("Check the program details and try again."),
    });
  }

  function toggleDepartmentStatus() {
    if (!departmentToToggle) return;
    const status = departmentToToggle.status === "active" ? "inactive" : "active";
    router.patch(
      `/departments/${departmentToToggle.id}/status`,
      { status },
      {
        preserveScroll: true,
        onSuccess: () =>
          toast.success(status === "active" ? "Department activated" : "Department deactivated"),
        onError: () => toast.error("Could not update the department status."),
        onFinish: () => setDepartmentToToggle(null),
      },
    );
  }

  function toggleProgramStatus() {
    if (!programToToggle) return;
    const status = programToToggle.status === "active" ? "inactive" : "active";
    router.patch(
      `/programs/${programToToggle.id}/status`,
      { status },
      {
        preserveScroll: true,
        onSuccess: () =>
          toast.success(status === "active" ? "Program activated" : "Program deactivated"),
        onError: () => toast.error("Could not update the program status."),
        onFinish: () => setProgramToToggle(null),
      },
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-semibold text-foreground">
          Departments &amp; Programs
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the academic structure for your university. Inactive departments and programs
          remain on existing student records but cannot be used for new student enrollment.
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="size-4" />
              Create a department
            </CardTitle>
            <CardDescription>
              Departments and their codes are unique within your university.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createDepartment} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="new-department-name">Department name</Label>
                  <Input
                    id="new-department-name"
                    value={departmentForm.data.name}
                    onChange={(event) => departmentForm.setData("name", event.target.value)}
                    required
                  />
                  {departmentForm.errors.name && (
                    <p className="text-xs text-destructive">{departmentForm.errors.name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-department-code">Department code</Label>
                  <Input
                    id="new-department-code"
                    value={departmentForm.data.code}
                    onChange={(event) => departmentForm.setData("code", event.target.value)}
                    required
                  />
                  {departmentForm.errors.code && (
                    <p className="text-xs text-destructive">{departmentForm.errors.code}</p>
                  )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="new-department-description">Description (optional)</Label>
                  <Textarea
                    id="new-department-description"
                    value={departmentForm.data.description}
                    onChange={(event) => departmentForm.setData("description", event.target.value)}
                    rows={2}
                  />
                  {departmentForm.errors.description && (
                    <p className="text-xs text-destructive">{departmentForm.errors.description}</p>
                  )}
                </div>
              </div>
              <Button type="submit" disabled={departmentForm.processing}>
                <Plus className="size-4" />
                Create department
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="size-4" />
              Create a program
            </CardTitle>
            <CardDescription>
              Programs belong to one active department. Codes are unique within each department.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeDepartments.length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Create or activate a department before adding a program.
              </p>
            ) : (
              <form onSubmit={createProgram} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-program-department">Department</Label>
                  <Select
                    value={programForm.data.department_id}
                    onValueChange={(value) => programForm.setData("department_id", value)}
                  >
                    <SelectTrigger id="new-program-department">
                      <SelectValue placeholder="Select a department" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeDepartments.map((department) => (
                        <SelectItem key={department.id} value={department.id.toString()}>
                          {department.name} ({department.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {programForm.errors.department_id && (
                    <p className="text-xs text-destructive">{programForm.errors.department_id}</p>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="new-program-name">Program name</Label>
                    <Input
                      id="new-program-name"
                      value={programForm.data.name}
                      onChange={(event) => programForm.setData("name", event.target.value)}
                      required
                    />
                    {programForm.errors.name && (
                      <p className="text-xs text-destructive">{programForm.errors.name}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-program-code">Program code</Label>
                    <Input
                      id="new-program-code"
                      value={programForm.data.code}
                      onChange={(event) => programForm.setData("code", event.target.value)}
                      required
                    />
                    {programForm.errors.code && (
                      <p className="text-xs text-destructive">{programForm.errors.code}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-program-award">Award</Label>
                    <Input
                      id="new-program-award"
                      value={programForm.data.award}
                      onChange={(event) => programForm.setData("award", event.target.value)}
                      required
                    />
                    {programForm.errors.award && (
                      <p className="text-xs text-destructive">{programForm.errors.award}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-program-duration">Duration (years)</Label>
                    <Input
                      id="new-program-duration"
                      type="number"
                      min={1}
                      max={10}
                      value={programForm.data.duration_years}
                      onChange={(event) =>
                        programForm.setData("duration_years", Number(event.target.value))
                      }
                      required
                    />
                    {programForm.errors.duration_years && (
                      <p className="text-xs text-destructive">
                        {programForm.errors.duration_years}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="new-program-description">Description (optional)</Label>
                    <Textarea
                      id="new-program-description"
                      value={programForm.data.description}
                      onChange={(event) => programForm.setData("description", event.target.value)}
                      rows={2}
                    />
                    {programForm.errors.description && (
                      <p className="text-xs text-destructive">{programForm.errors.description}</p>
                    )}
                  </div>
                </div>
                <Button type="submit" disabled={programForm.processing}>
                  <Plus className="size-4" />
                  Create program
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Your academic structure</h2>
          <p className="text-sm text-muted-foreground">
            Deactivation preserves existing student and program records.
          </p>
        </div>
        {departments.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <GraduationCap className="mx-auto mb-2 size-8 text-muted-foreground" />
              <p className="font-medium">No departments yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create a department to start building your academic structure.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {departments.map((department) => (
              <Card key={department.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="rounded-lg bg-primary/10 p-2 text-primary">
                        <GraduationCap className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{department.name}</h3>
                        <p className="text-xs text-muted-foreground">{department.code}</p>
                      </div>
                    </div>
                    <Badge variant={department.status === "active" ? "default" : "outline"}>
                      {department.status}
                    </Badge>
                  </div>
                  {department.description && (
                    <p className="text-sm text-muted-foreground">{department.description}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openDepartmentEditor(department)}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={department.status === "active" ? "destructive" : "outline"}
                      onClick={() => setDepartmentToToggle(department)}
                    >
                      <Power className="size-3.5" />
                      {department.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                  </div>

                  <div className="space-y-2 border-t pt-3">
                    <h4 className="text-sm font-medium">
                      Programs{" "}
                      <span className="text-muted-foreground">({department.programs.length})</span>
                    </h4>
                    {department.programs.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No programs in this department.
                      </p>
                    ) : (
                      <div className="divide-y rounded-md border">
                        {department.programs.map((program) => (
                          <div
                            key={program.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{program.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {program.code} · {program.award} · {program.duration_years} years
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={program.status === "active" ? "default" : "outline"}>
                                {program.status}
                              </Badge>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={`Edit ${program.name}`}
                                onClick={() => openProgramEditor(program)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={program.status === "active" ? "destructive" : "outline"}
                                disabled={
                                  department.status !== "active" && program.status !== "active"
                                }
                                onClick={() => setProgramToToggle(program)}
                              >
                                {program.status === "active" ? "Deactivate" : "Activate"}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(editingDepartment)}
        onOpenChange={(open) => {
          if (!open) setEditingDepartment(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit department</DialogTitle>
            <DialogDescription>Update the name, code, or description.</DialogDescription>
          </DialogHeader>
          <form onSubmit={updateDepartment} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-department-name">Department name</Label>
              <Input
                id="edit-department-name"
                value={departmentEditForm.data.name}
                onChange={(event) => departmentEditForm.setData("name", event.target.value)}
                required
              />
              {departmentEditForm.errors.name && (
                <p className="text-xs text-destructive">{departmentEditForm.errors.name}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-department-code">Department code</Label>
              <Input
                id="edit-department-code"
                value={departmentEditForm.data.code}
                onChange={(event) => departmentEditForm.setData("code", event.target.value)}
                required
              />
              {departmentEditForm.errors.code && (
                <p className="text-xs text-destructive">{departmentEditForm.errors.code}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-department-description">Description</Label>
              <Textarea
                id="edit-department-description"
                value={departmentEditForm.data.description}
                onChange={(event) => departmentEditForm.setData("description", event.target.value)}
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={departmentEditForm.processing}>
                Save department
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingProgram)}
        onOpenChange={(open) => {
          if (!open) setEditingProgram(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit program</DialogTitle>
            <DialogDescription>Update this program’s academic details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={updateProgram} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-program-name">Program name</Label>
                <Input
                  id="edit-program-name"
                  value={programEditForm.data.name}
                  onChange={(event) => programEditForm.setData("name", event.target.value)}
                  required
                />
                {programEditForm.errors.name && (
                  <p className="text-xs text-destructive">{programEditForm.errors.name}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-program-code">Program code</Label>
                <Input
                  id="edit-program-code"
                  value={programEditForm.data.code}
                  onChange={(event) => programEditForm.setData("code", event.target.value)}
                  required
                />
                {programEditForm.errors.code && (
                  <p className="text-xs text-destructive">{programEditForm.errors.code}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-program-award">Award</Label>
                <Input
                  id="edit-program-award"
                  value={programEditForm.data.award}
                  onChange={(event) => programEditForm.setData("award", event.target.value)}
                  required
                />
                {programEditForm.errors.award && (
                  <p className="text-xs text-destructive">{programEditForm.errors.award}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-program-duration">Duration (years)</Label>
                <Input
                  id="edit-program-duration"
                  type="number"
                  min={1}
                  max={10}
                  value={programEditForm.data.duration_years}
                  onChange={(event) =>
                    programEditForm.setData("duration_years", Number(event.target.value))
                  }
                  required
                />
                {programEditForm.errors.duration_years && (
                  <p className="text-xs text-destructive">
                    {programEditForm.errors.duration_years}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="edit-program-description">Description</Label>
                <Textarea
                  id="edit-program-description"
                  value={programEditForm.data.description}
                  onChange={(event) => programEditForm.setData("description", event.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={programEditForm.processing}>
                Save program
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(departmentToToggle)}
        onOpenChange={(open) => {
          if (!open) setDepartmentToToggle(null);
        }}
        title={
          departmentToToggle?.status === "active"
            ? "Deactivate department?"
            : "Activate department?"
        }
        description={
          departmentToToggle?.status === "active"
            ? "Existing student records are preserved, but programs in this department will no longer be available for new enrollment."
            : "This department and its active programs will be available for new student enrollment again."
        }
        confirmLabel={departmentToToggle?.status === "active" ? "Deactivate" : "Activate"}
        variant={departmentToToggle?.status === "active" ? "destructive" : "default"}
        onConfirm={toggleDepartmentStatus}
      />
      <ConfirmDialog
        open={Boolean(programToToggle)}
        onOpenChange={(open) => {
          if (!open) setProgramToToggle(null);
        }}
        title={programToToggle?.status === "active" ? "Deactivate program?" : "Activate program?"}
        description="Existing students remain enrolled in this program. Its status only affects new student enrollment."
        confirmLabel={programToToggle?.status === "active" ? "Deactivate" : "Activate"}
        variant={programToToggle?.status === "active" ? "destructive" : "default"}
        onConfirm={toggleProgramStatus}
      />
    </div>
  );
}
