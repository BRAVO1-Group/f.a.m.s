import { useState } from "react";
import { router, useForm, usePage } from "@inertiajs/react";
import { Building2, GraduationCap, Pencil, Plus, Power, ShieldCheck } from "lucide-react";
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

type UniversityWorkspace = {
  id: number;
  name: string;
  code: string;
  country: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  status: string;
  departments_count: number;
  admins_count: number;
};

export default function UniversitiesPage() {
  const { props } = usePage<{ universities: UniversityWorkspace[] }>();
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState<UniversityWorkspace | null>(null);
  const [workspaceToToggle, setWorkspaceToToggle] = useState<UniversityWorkspace | null>(null);
  const form = useForm({
    name: "",
    code: "",
    country: "Uganda",
    email: "",
    phone: "",
    website: "",
    address: "",
    admin_name: "",
    admin_email: "",
    admin_password: "",
    admin_password_confirmation: "",
  });
  const editForm = useForm({
    name: "",
    code: "",
    country: "",
    email: "",
    phone: "",
    website: "",
    address: "",
  });

  function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    form.post("/universities", {
      preserveScroll: true,
      onSuccess: () => {
        form.reset();
        form.setData("country", "Uganda");
        setCreateWorkspaceOpen(false);
        toast.success("University workspace created");
      },
      onError: () => toast.error("Check the workspace and administrator details."),
    });
  }

  function openEditWorkspace(workspace: UniversityWorkspace) {
    setEditingWorkspace(workspace);
    editForm.setData({
      name: workspace.name,
      code: workspace.code,
      country: workspace.country,
      email: workspace.email ?? "",
      phone: workspace.phone ?? "",
      website: workspace.website ?? "",
      address: workspace.address ?? "",
    });
  }

  function updateWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingWorkspace) return;

    editForm.put(`/universities/${editingWorkspace.id}`, {
      preserveScroll: true,
      onSuccess: () => {
        setEditingWorkspace(null);
        toast.success("University workspace updated");
      },
      onError: () => toast.error("Check the workspace details and try again."),
    });
  }

  function toggleWorkspaceStatus() {
    if (!workspaceToToggle) return;

    const status = workspaceToToggle.status === "active" ? "suspended" : "active";
    router.patch(
      `/universities/${workspaceToToggle.id}/status`,
      { status },
      {
        preserveScroll: true,
        onSuccess: () => {
          toast.success(
            status === "active"
              ? "University workspace reactivated"
              : "University workspace suspended",
          );
        },
        onError: () => toast.error("Could not update the workspace status."),
      },
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            University Workspaces
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Manage isolated university workspaces and their administrators.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateWorkspaceOpen(true)}>
          <Plus className="size-4" />
          Create workspace
        </Button>
      </header>

      <Dialog open={createWorkspaceOpen} onOpenChange={setCreateWorkspaceOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="size-5 text-primary" />
              Create university workspace
            </DialogTitle>
            <DialogDescription>
              Configure the workspace and provision its initial University Admin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createWorkspace} className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="workspace-name">University name</Label>
                <Input
                  id="workspace-name"
                  value={form.data.name}
                  onChange={(event) => form.setData("name", event.target.value)}
                  aria-invalid={Boolean(form.errors.name)}
                  required
                />
                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspace-code">Workspace code</Label>
                <Input
                  id="workspace-code"
                  value={form.data.code}
                  onChange={(event) => form.setData("code", event.target.value)}
                  aria-invalid={Boolean(form.errors.code)}
                  required
                />
                {form.errors.code && <p className="text-xs text-destructive">{form.errors.code}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspace-country">Country</Label>
                <Input
                  id="workspace-country"
                  value={form.data.country}
                  onChange={(event) => form.setData("country", event.target.value)}
                  aria-invalid={Boolean(form.errors.country)}
                  required
                />
                {form.errors.country && (
                  <p className="text-xs text-destructive">{form.errors.country}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspace-email">University contact email</Label>
                <Input
                  id="workspace-email"
                  type="email"
                  value={form.data.email}
                  onChange={(event) => form.setData("email", event.target.value)}
                />
                {form.errors.email && (
                  <p className="text-xs text-destructive">{form.errors.email}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspace-phone">Phone</Label>
                <Input
                  id="workspace-phone"
                  value={form.data.phone}
                  onChange={(event) => form.setData("phone", event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspace-website">Website</Label>
                <Input
                  id="workspace-website"
                  type="url"
                  value={form.data.website}
                  onChange={(event) => form.setData("website", event.target.value)}
                />
                {form.errors.website && (
                  <p className="text-xs text-destructive">{form.errors.website}</p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="workspace-address">Address</Label>
                <Input
                  id="workspace-address"
                  value={form.data.address}
                  onChange={(event) => form.setData("address", event.target.value)}
                />
              </div>
            </section>

            <section className="space-y-4 rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold">Initial University Admin</h2>
                  <p className="text-xs text-muted-foreground">
                    This account is linked exclusively to the new workspace.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="admin-name">Admin name</Label>
                  <Input
                    id="admin-name"
                    value={form.data.admin_name}
                    onChange={(event) => form.setData("admin_name", event.target.value)}
                    aria-invalid={Boolean(form.errors.admin_name)}
                    required
                  />
                  {form.errors.admin_name && (
                    <p className="text-xs text-destructive">{form.errors.admin_name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-email">Admin email</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    value={form.data.admin_email}
                    onChange={(event) => form.setData("admin_email", event.target.value)}
                    aria-invalid={Boolean(form.errors.admin_email)}
                    required
                  />
                  {form.errors.admin_email && (
                    <p className="text-xs text-destructive">{form.errors.admin_email}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-password">Temporary password</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    autoComplete="new-password"
                    value={form.data.admin_password}
                    onChange={(event) => form.setData("admin_password", event.target.value)}
                    aria-invalid={Boolean(form.errors.admin_password)}
                    minLength={12}
                    required
                  />
                  {form.errors.admin_password && (
                    <p className="text-xs text-destructive">{form.errors.admin_password}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-password-confirmation">Confirm temporary password</Label>
                  <Input
                    id="admin-password-confirmation"
                    type="password"
                    autoComplete="new-password"
                    value={form.data.admin_password_confirmation}
                    onChange={(event) =>
                      form.setData("admin_password_confirmation", event.target.value)
                    }
                    aria-invalid={Boolean(form.errors.admin_password_confirmation)}
                    required
                  />
                  {form.errors.admin_password_confirmation && (
                    <p className="text-xs text-destructive">
                      {form.errors.admin_password_confirmation}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateWorkspaceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.processing}>
                <Building2 className="size-4" />
                {form.processing ? "Creating workspace…" : "Create workspace"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Provisioned workspaces</h2>
          <p className="text-sm text-muted-foreground">
            Only university workspace metadata is shown here.
          </p>
        </div>
        {props.universities.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Building2 className="size-8 text-muted-foreground" />
              <p className="font-medium">No university workspaces yet</p>
              <p className="text-sm text-muted-foreground">
                Create the first isolated university workspace above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {props.universities.map((university) => (
              <Card key={university.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-primary/10 p-2 text-primary">
                        <GraduationCap className="size-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{university.name}</h3>
                        <p className="text-xs text-muted-foreground">{university.code}</p>
                      </div>
                    </div>
                    <Badge variant={university.status === "active" ? "default" : "outline"}>
                      {university.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 border-t pt-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">University Admins</p>
                      <p className="font-medium">{university.admins_count}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Departments</p>
                      <p className="font-medium">{university.departments_count}</p>
                    </div>
                  </div>
                  {university.email && (
                    <p className="truncate text-xs text-muted-foreground">{university.email}</p>
                  )}
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditWorkspace(university)}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={university.status === "active" ? "destructive" : "outline"}
                      onClick={() => setWorkspaceToToggle(university)}
                    >
                      <Power className="size-3.5" />
                      {university.status === "active" ? "Suspend" : "Reactivate"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(editingWorkspace)}
        onOpenChange={(open) => {
          if (!open) setEditingWorkspace(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit university workspace</DialogTitle>
            <DialogDescription>
              Update this workspace’s contact and identifying information.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={updateWorkspace} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-name">University name</Label>
                <Input
                  id="edit-workspace-name"
                  value={editForm.data.name}
                  onChange={(event) => editForm.setData("name", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.name)}
                  required
                />
                {editForm.errors.name && (
                  <p className="text-xs text-destructive">{editForm.errors.name}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-code">Workspace code</Label>
                <Input
                  id="edit-workspace-code"
                  value={editForm.data.code}
                  onChange={(event) => editForm.setData("code", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.code)}
                  required
                />
                {editForm.errors.code && (
                  <p className="text-xs text-destructive">{editForm.errors.code}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-country">Country</Label>
                <Input
                  id="edit-workspace-country"
                  value={editForm.data.country}
                  onChange={(event) => editForm.setData("country", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.country)}
                  required
                />
                {editForm.errors.country && (
                  <p className="text-xs text-destructive">{editForm.errors.country}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-email">Contact email</Label>
                <Input
                  id="edit-workspace-email"
                  type="email"
                  value={editForm.data.email}
                  onChange={(event) => editForm.setData("email", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.email)}
                />
                {editForm.errors.email && (
                  <p className="text-xs text-destructive">{editForm.errors.email}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-phone">Phone</Label>
                <Input
                  id="edit-workspace-phone"
                  value={editForm.data.phone}
                  onChange={(event) => editForm.setData("phone", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.phone)}
                />
                {editForm.errors.phone && (
                  <p className="text-xs text-destructive">{editForm.errors.phone}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-workspace-website">Website</Label>
                <Input
                  id="edit-workspace-website"
                  type="url"
                  value={editForm.data.website}
                  onChange={(event) => editForm.setData("website", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.website)}
                />
                {editForm.errors.website && (
                  <p className="text-xs text-destructive">{editForm.errors.website}</p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="edit-workspace-address">Address</Label>
                <Input
                  id="edit-workspace-address"
                  value={editForm.data.address}
                  onChange={(event) => editForm.setData("address", event.target.value)}
                  aria-invalid={Boolean(editForm.errors.address)}
                />
                {editForm.errors.address && (
                  <p className="text-xs text-destructive">{editForm.errors.address}</p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={editForm.processing}>
                {editForm.processing ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(workspaceToToggle)}
        onOpenChange={(open) => {
          if (!open) setWorkspaceToToggle(null);
        }}
        title={
          workspaceToToggle?.status === "active"
            ? "Suspend university workspace?"
            : "Reactivate university workspace?"
        }
        description={
          workspaceToToggle?.status === "active" ? (
            <>
              Users in <strong>{workspaceToToggle.name}</strong> will lose access while the
              workspace is suspended. Its data will be retained and can be restored by reactivating
              it.
            </>
          ) : (
            <>
              Users in <strong>{workspaceToToggle?.name}</strong> will regain access to their
              workspace.
            </>
          )
        }
        confirmLabel={workspaceToToggle?.status === "active" ? "Suspend workspace" : "Reactivate"}
        variant={workspaceToToggle?.status === "active" ? "destructive" : "default"}
        onConfirm={toggleWorkspaceStatus}
      />
    </div>
  );
}
