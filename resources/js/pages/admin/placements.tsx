import { useState, useEffect } from "react";
import { router, usePage } from "@inertiajs/react";
import { Building2, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  activities,
  profiles,
  userRoles,
  uid,
  getStoredOrganizations,
  saveStoredOrganizations,
  getStoredInternships,
  saveStoredInternships,
  type MockOrganization,
  type MockInternship,
} from "@/lib/mock-data";

type ServerPlacement = {
  id: string | number;
  student_id: string | number;
  organization_id: string | number;
  supervisor_id?: string | number | null;
  description?: string | null;
  organization?: { name?: string | null; industry?: string | null };
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  days_per_week?: number | null;
  duration_months?: number | null;
  required_days?: number | null;
  acceptance_letter_path?: string | null;
  student_confirmed_at?: string | null;
};

function parseDateOnly(value: string): Date | null {
  if (!value) return null;

  const [yearPart, monthPart, dayPart] = value.split("-");
  if (!yearPart || !monthPart || !dayPart) return null;

  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function calculateEndDate(startDate: string, durationMonths: number): string {
  const start = parseDateOnly(startDate);
  if (!start || !Number.isInteger(durationMonths) || durationMonths < 1) return "";

  const targetMonth = start.getUTCMonth() + durationMonths;
  const targetYear = start.getUTCFullYear() + Math.floor(targetMonth / 12);
  const monthIndex = targetMonth % 12;
  const day = Math.min(
    start.getUTCDate(),
    new Date(Date.UTC(targetYear, monthIndex + 1, 0)).getUTCDate(),
  );
  const end = new Date(Date.UTC(targetYear, monthIndex, day));
  return end.toISOString().slice(0, 10);
}

function calculateRequiredDays(startDate: string, endDate: string, daysPerWeek: number): number {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end || !Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
    return 0;
  }

  const calendarDays = Math.floor((end.getTime() - start.getTime()) / 86400000);
  return calendarDays > 0 ? Math.round((calendarDays * daysPerWeek) / 7) : 0;
}

function inferDurationMonths(startDate: string, endDate: string): number {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end) return 3;

  const calendarDays = Math.floor((end.getTime() - start.getTime()) / 86400000);
  return Math.max(1, Math.round(calendarDays / 30.436875));
}

function toMockPlacement(placement: ServerPlacement): MockInternship {
  const startDate = placement.start_date
    ? String(placement.start_date).slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const endDate = placement.end_date
    ? String(placement.end_date).slice(0, 10)
    : calculateEndDate(startDate, placement.duration_months ?? 3);
  const daysPerWeek = placement.days_per_week ?? 5;
  const durationMonths = placement.duration_months ?? inferDurationMonths(startDate, endDate);

  return {
    id: String(placement.id),
    student_id: String(placement.student_id),
    organization_id: String(placement.organization_id),
    supervisor_id: placement.supervisor_id ? String(placement.supervisor_id) : "",
    position: placement.description || "Software Engineering Intern",
    department: placement.organization?.industry || "Engineering",
    start_date: startDate,
    end_date: endDate,
    days_per_week: daysPerWeek,
    duration_months: durationMonths,
    required_days:
      placement.required_days ?? calculateRequiredDays(startDate, endDate, daysPerWeek),
    status:
      placement.status === "completed" || placement.status === "pending"
        ? placement.status
        : "active",
    organization_name: placement.organization?.name ?? undefined,
    acceptance_letter_path: placement.acceptance_letter_path ?? null,
    student_confirmed_at: placement.student_confirmed_at ?? null,
  };
}

export default function AdminPage() {
  const { props } = usePage<{
    placements?: ServerPlacement[];
    students?: any[];
    supervisors?: any[];
    organizations?: any[];
  }>();

  const [orgsList, setOrgsList] = useState<MockOrganization[]>(() => {
    if (props.organizations !== undefined) {
      return props.organizations.map((o: any) => ({
        id: String(o.id),
        name: o.name,
        industry: o.industry || "Technology & Services",
        address: o.address || "Kampala, Uganda",
        contact_person: "HR Department",
        contact_email: o.email || "info@organization.org",
      }));
    }
    return getStoredOrganizations();
  });

  const [placementsList, setPlacementsList] = useState<MockInternship[]>(() => {
    if (props.placements !== undefined) {
      return props.placements.map(toMockPlacement);
    }
    return getStoredInternships();
  });

  const [orgOpen, setOrgOpen] = useState(false);
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [deletingOrg, setDeletingOrg] = useState<MockOrganization | null>(null);

  const [placeOpen, setPlaceOpen] = useState(false);
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [deletingPlace, setDeletingPlace] = useState<MockInternship | null>(null);

  const [savingOrg, setSavingOrg] = useState(false);
  const [savingPlace, setSavingPlace] = useState(false);
  const initialStartDate = new Date().toISOString().slice(0, 10);
  const initialDaysPerWeek = 5;
  const initialDurationMonths = 3;
  const initialEndDate = calculateEndDate(initialStartDate, initialDurationMonths);
  const [org, setOrg] = useState<Omit<MockOrganization, "id">>({
    name: "",
    industry: "",
    address: "",
    contact_person: "",
    contact_email: "",
  });
  const [place, setPlace] = useState<Omit<MockInternship, "id" | "status">>({
    student_id: "",
    organization_id: "",
    supervisor_id: "",
    position: "",
    department: "",
    start_date: initialStartDate,
    end_date: initialEndDate,
    days_per_week: initialDaysPerWeek,
    duration_months: initialDurationMonths,
    required_days: calculateRequiredDays(
      initialStartDate,
      initialEndDate,
      initialDaysPerWeek,
    ),
  });

  useEffect(() => {
    if (props.placements !== undefined) {
      const serverPlacements = props.placements.map(toMockPlacement);
      setPlacementsList(serverPlacements);
    }
  }, [props.placements]);

  const people = profiles.map((p) => ({
    ...p,
    roles: userRoles.filter((r) => r.user_id === p.id).map((r) => r.role as string),
  }));

  const students = props.students !== undefined
    ? props.students.map((s: any) => ({
        id: String(s.id),
        full_name: s.user?.name ?? "Student",
        email: s.user?.email ?? "",
        institution: s.program?.department?.university?.name ?? "",
        roles: ["student"],
      }))
    : people.filter((p) => p.roles.includes("student"));

  const supervisors = props.supervisors !== undefined
    ? props.supervisors.filter((s: any) => s.type !== "university").map((s: any) => ({
        id: String(s.id),
        full_name: s.user?.name ?? "Supervisor",
        email: s.user?.email ?? "",
        roles: ["supervisor"],
      }))
    : people.filter((p) => p.roles.includes("supervisor"));

  const nameOf = (id: string | null) => {
    if (!id) return "—";
    const foundProp = [...students, ...supervisors].find((x: any) => String(x.id) === String(id));
    if (foundProp?.full_name) return foundProp.full_name;
    const p = people.find((x) => x.id === id);
    return p?.full_name || p?.email || `ID #${id}`;
  };

  const orgNameOf = (id: string, placement?: MockInternship) =>
    orgsList.find((o) => String(o.id) === String(id))?.name ?? placement?.organization_name ?? "—";

  function openEditOrg(item: MockOrganization) {
    setEditingOrgId(item.id);
    setOrg({
      name: item.name,
      industry: item.industry,
      address: item.address,
      contact_person: item.contact_person,
      contact_email: item.contact_email,
    });
    setOrgOpen(true);
  }

  async function createOrg() {
    if (!org.name.trim() || !org.industry.trim() || !org.contact_email.trim()) {
      toast.warning("Empty Form Warning", {
        description: "Please fill in the Organization Name, Industry, and Contact Email.",
      });
      return;
    }
    setSavingOrg(true);
    await new Promise((r) => setTimeout(r, 400));

    if (editingOrgId) {
      const updated = orgsList.map((o) =>
        o.id === editingOrgId ? { ...o, ...org } : o,
      );
      setOrgsList(updated);
      saveStoredOrganizations(updated);
      setEditingOrgId(null);
      toast.success("Organization updated");
    } else {
      const newOrg: MockOrganization = { id: uid(), ...org };
      const updated = [newOrg, ...orgsList];
      setOrgsList(updated);
      saveStoredOrganizations(updated);
      toast.success("Organization added");
    }

    setSavingOrg(false);
    setOrgOpen(false);
    setOrg({ name: "", industry: "", address: "", contact_person: "", contact_email: "" });
  }

  function openEditPlacement(item: MockInternship) {
    setEditingPlaceId(item.id);
    const daysPerWeek = item.days_per_week ?? 5;
    const durationMonths = item.duration_months ?? inferDurationMonths(item.start_date, item.end_date);
    const endDate = calculateEndDate(item.start_date, durationMonths);
    setPlace({
      student_id: item.student_id,
      organization_id: item.organization_id,
      supervisor_id: item.supervisor_id ?? "",
      position: item.position ?? "",
      department: item.department ?? "",
      start_date: item.start_date,
      end_date: endDate,
      days_per_week: daysPerWeek,
      duration_months: durationMonths,
      required_days: calculateRequiredDays(item.start_date, endDate, daysPerWeek),
    });
    setPlaceOpen(true);
  }

  async function createPlacement() {
    if (
      !place.student_id ||
      !place.organization_id ||
      !place.position.trim() ||
      !place.days_per_week ||
      !place.duration_months
    ) {
      toast.warning("Empty Form Warning", {
        description: "Complete the student, organization, position, and placement schedule fields.",
      });
      return;
    }
    setSavingPlace(true);

    const backendPayload = {
      student_id: place.student_id,
      organization_id: place.organization_id,
      supervisor_id: place.supervisor_id || null,
      start_date: place.start_date,
      end_date: place.end_date,
      days_per_week: place.days_per_week,
      duration_months: place.duration_months,
      status: "active",
      description: `${place.position} - ${place.department}`,
    };

    if (editingPlaceId) {
      const updated = placementsList.map((i) =>
        i.id === editingPlaceId ? { ...i, ...place } : i,
      );
      setPlacementsList(updated);
      saveStoredInternships(updated);

      if (!isNaN(Number(editingPlaceId))) {
        router.put(`/placements/${editingPlaceId}`, backendPayload, {
          preserveScroll: true,
          onError: () => toast.error("Could not sync placement update to server"),
        });
      }

      setEditingPlaceId(null);
      toast.success("Placement updated");
    } else {
      const newPlacement: MockInternship = { id: uid(), status: "active", ...place };
      const updated = [newPlacement, ...placementsList];
      setPlacementsList(updated);
      saveStoredInternships(updated);

      router.post("/placements", backendPayload, {
        preserveScroll: true,
        onError: () => toast.error("Could not sync placement to server"),
      });

      toast.success("Placement created");
    }

    setSavingPlace(false);
    setPlaceOpen(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Administration</h1>
        <p className="text-sm text-muted-foreground">
          Manage people, host organizations and internship placements.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Students" value={students.length} />
        <Stat label="Supervisors" value={supervisors.length} />
        <Stat label="Organizations" value={orgsList.length} />
        <Stat
          label="Active placements"
          value={placementsList.filter((i) => i.status === "active").length}
        />
      </div>

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="orgs">Organizations</TabsTrigger>
          <TabsTrigger value="placements">Placements</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="mt-4">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4" /> Students &amp; participation
              </CardTitle>
              <CardDescription>Students with no approved entries need follow-up.</CardDescription>
            </CardHeader>
            <CardContent>
              {students.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No students yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Institution</TableHead>
                        <TableHead className="text-right">Entries</TableHead>
                        <TableHead className="text-right">Approved</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((s) => {
                        const mine = activities.filter((c) => c.student_id === s.id);
                        const ok = mine.filter((c) => c.status === "approved").length;
                        return (
                          <TableRow key={s.id}>
                            <TableCell className="font-medium">
                              {s.full_name || s.email}
                              <div className="text-xs text-muted-foreground">{s.email}</div>
                            </TableCell>
                            <TableCell>{s.institution || "—"}</TableCell>
                            <TableCell className="text-right">{mine.length}</TableCell>
                            <TableCell className="text-right">{ok}</TableCell>
                            <TableCell className="text-right">
                              <Badge variant={mine.length === 0 ? "destructive" : "secondary"}>
                                {mine.length === 0 ? "Inactive" : "Active"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orgs" className="mt-4">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="size-4" /> Host organizations
                </CardTitle>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingOrgId(null);
                  setOrg({ name: "", industry: "", address: "", contact_person: "", contact_email: "" });
                  setOrgOpen(true);
                }}
              >
                <Plus className="size-4" /> Add
              </Button>
            </CardHeader>
            <CardContent>
              {orgsList.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No Host Organizations Registered"
                  description="Add partner companies that host student interns."
                  actionLabel="Add Organization"
                  onAction={() => setOrgOpen(true)}
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Industry</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orgsList.map((o) => (
                        <TableRow key={o.id}>
                          <TableCell className="font-medium">{o.name}</TableCell>
                          <TableCell>{o.industry || "—"}</TableCell>
                          <TableCell>
                            {o.contact_person || "—"}
                            <div className="text-xs text-muted-foreground">{o.contact_email}</div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditOrg(o)}
                                className="h-7 w-7 p-0"
                                title="Edit Organization"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeletingOrg(o)}
                                className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                title="Delete Organization"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="placements" className="mt-4">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Internship placements</CardTitle>
              <Button
                size="sm"
                onClick={() => {
                  setEditingPlaceId(null);
                  setPlaceOpen(true);
                }}
              >
                <Plus className="size-4" /> New placement
              </Button>
            </CardHeader>
            <CardContent>
              {placementsList.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No Internship Placements Recorded"
                  description="Click 'New placement' to assign a student to a host organization and supervisor."
                  actionLabel="Create Placement"
                  onAction={() => setPlaceOpen(true)}
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Supervisor</TableHead>
                        <TableHead>Period</TableHead>
                        <TableHead>Student Confirmation</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {placementsList.map((i) => (
                        <TableRow key={i.id}>
                          <TableCell className="font-medium">{nameOf(i.student_id)}</TableCell>
                          <TableCell>{orgNameOf(i.organization_id, i)}</TableCell>
                          <TableCell>{nameOf(i.supervisor_id)}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {i.start_date} → {i.end_date}
                          </TableCell>
                          <TableCell className="text-xs">
                            {i.student_confirmed_at ? (
                              <div className="flex flex-col items-start gap-1">
                                <span>{new Date(i.student_confirmed_at).toLocaleDateString()}</span>
                                {i.acceptance_letter_path && (
                                  <a
                                    href={`/placements/${i.id}/acceptance-letter`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-primary underline-offset-4 hover:underline"
                                  >
                                    View letter
                                  </a>
                                )}
                              </div>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="capitalize">
                              {i.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditPlacement(i)}
                                className="h-7 w-7 p-0"
                                title="Edit Placement"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeletingPlace(i)}
                                className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                title="Delete Placement"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Yes / No Confirmation Dialogs for Deleting Organization or Placement */}
      <ConfirmDialog
        open={Boolean(deletingOrg)}
        onOpenChange={(v) => {
          if (!v) setDeletingOrg(null);
        }}
        title="Delete Host Organization?"
        description={
          deletingOrg
            ? `Are you sure you want to delete "${deletingOrg.name}" from the host organizations directory?`
            : ""
        }
        confirmLabel="Yes, Delete Organization"
        cancelLabel="No, Keep It"
        variant="destructive"
        onConfirm={() => {
          if (deletingOrg) {
            const updated = orgsList.filter((o) => o.id !== deletingOrg.id);
            setOrgsList(updated);
            saveStoredOrganizations(updated);
            setDeletingOrg(null);
            toast.success("Organization deleted");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingPlace)}
        onOpenChange={(v) => {
          if (!v) setDeletingPlace(null);
        }}
        title="Delete Internship Placement Record?"
        description="Are you sure you want to permanently remove this student placement record?"
        confirmLabel="Yes, Delete Placement"
        cancelLabel="No, Cancel"
        variant="destructive"
        onConfirm={() => {
          if (deletingPlace) {
            const updated = placementsList.filter((p) => p.id !== deletingPlace.id);
            setPlacementsList(updated);
            saveStoredInternships(updated);

            if (!isNaN(Number(deletingPlace.id))) {
              router.delete(`/placements/${deletingPlace.id}`, {
                preserveScroll: true,
                onError: () => toast.error("Could not delete placement from server"),
              });
            }

            setDeletingPlace(null);
            toast.success("Placement deleted");
          }
        }}
      />

      {/* Add Organization dialog */}
      <Dialog open={orgOpen} onOpenChange={setOrgOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add organization</DialogTitle>
            <DialogDescription>Register a company that hosts interns.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" value={org.name} onChange={(v) => setOrg({ ...org, name: v })} />
            <Field
              label="Industry"
              value={org.industry}
              onChange={(v) => setOrg({ ...org, industry: v })}
            />
            <Field
              label="Address"
              value={org.address}
              onChange={(v) => setOrg({ ...org, address: v })}
            />
            <Field
              label="Contact person"
              value={org.contact_person}
              onChange={(v) => setOrg({ ...org, contact_person: v })}
            />
            <Field
              label="Contact email"
              value={org.contact_email}
              onChange={(v) => setOrg({ ...org, contact_email: v })}
            />
          </div>
          <DialogFooter>
            <Button disabled={savingOrg || !org.name.trim()} onClick={createOrg}>
              {savingOrg ? <Loader2 className="size-4 animate-spin" /> : null} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Placement dialog */}
      <Dialog open={placeOpen} onOpenChange={setPlaceOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New placement</DialogTitle>
            <DialogDescription>
              Assign a student to an organization and supervisor.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Student</Label>
              <Select
                value={place.student_id}
                onValueChange={(v: string) => setPlace({ ...place, student_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name || s.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Organization</Label>
              <Select
                value={place.organization_id}
                onValueChange={(v: string) => setPlace({ ...place, organization_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {orgsList.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Supervisor</Label>
              <Select
                value={place.supervisor_id}
                onValueChange={(v: string) => setPlace({ ...place, supervisor_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {supervisors.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name || s.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Field
              label="Position"
              value={place.position}
              onChange={(v) => setPlace({ ...place, position: v })}
            />
            <div className="space-y-1.5">
              <Label>Days worked per week</Label>
              <Input
                type="number"
                min={1}
                max={7}
                step={1}
                required
                value={place.days_per_week ?? ""}
                onChange={(e) => {
                  const daysPerWeek = Number(e.target.value);
                  setPlace({
                    ...place,
                    days_per_week: daysPerWeek,
                    required_days: calculateRequiredDays(
                      place.start_date,
                      place.end_date,
                      daysPerWeek,
                    ),
                  });
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Duration (months)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                step={1}
                required
                value={place.duration_months ?? ""}
                onChange={(e) => {
                  const durationMonths = Number(e.target.value);
                  const endDate = calculateEndDate(place.start_date, durationMonths);
                  setPlace({
                    ...place,
                    duration_months: durationMonths,
                    end_date: endDate,
                    required_days: calculateRequiredDays(
                      place.start_date,
                      endDate,
                      place.days_per_week ?? 0,
                    ),
                  });
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Total workdays</Label>
              <Input type="number" readOnly value={place.required_days} />
              <p className="text-xs text-muted-foreground">
                Calculated from elapsed calendar weeks and rounded to a whole day.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Start date</Label>
              <Input
                type="date"
                required
                value={place.start_date}
                onChange={(e) => {
                  const startDate = e.target.value;
                  const endDate = calculateEndDate(startDate, place.duration_months ?? 0);
                  setPlace({
                    ...place,
                    start_date: startDate,
                    end_date: endDate,
                    required_days: calculateRequiredDays(
                      startDate,
                      endDate,
                      place.days_per_week ?? 0,
                    ),
                  });
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>End date</Label>
              <Input
                type="date"
                readOnly
                required
                value={place.end_date}
                className="read-only:cursor-not-allowed read-only:bg-muted/50"
              />
            </div>
          </div>
          <DialogFooter>
            <Button disabled={savingPlace || !place.student_id} onClick={createPlacement}>
              {savingPlace ? <Loader2 className="size-4 animate-spin" /> : null} Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="shadow-card">
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
