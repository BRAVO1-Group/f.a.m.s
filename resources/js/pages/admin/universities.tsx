import { Building2, GraduationCap, ShieldCheck } from "lucide-react";
import { useForm, usePage } from "@inertiajs/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type UniversityWorkspace = {
  id: number;
  name: string;
  code: string;
  country: string;
  email: string | null;
  status: string;
  departments_count: number;
  admins_count: number;
};

export default function UniversitiesPage() {
  const { props } = usePage<{ universities: UniversityWorkspace[] }>();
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

  function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    form.post("/universities", {
      preserveScroll: true,
      onSuccess: () => {
        form.reset();
        form.setData("country", "Uganda");
        toast.success("University workspace created");
      },
      onError: () => toast.error("Check the workspace and administrator details."),
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-semibold text-foreground">
          University Workspaces
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create isolated university tenants and provision their first University Admin.
        </p>
      </header>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="size-4" />
            Create a workspace
          </CardTitle>
          <CardDescription>
            University records, accounts, and academic activity are kept within their workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                  required
                />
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
                    required
                  />
                </div>
              </div>
            </section>

            <Button type="submit" disabled={form.processing}>
              <Building2 className="size-4" />
              {form.processing ? "Creating workspace…" : "Create university workspace"}
            </Button>
          </form>
        </CardContent>
      </Card>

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
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
