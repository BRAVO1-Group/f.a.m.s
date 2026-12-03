import { useState, type FormEvent } from "react";
import { Link, useForm } from "@inertiajs/react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type UniversityOption = { id: number; name: string };
type ProgramOption = {
  id: number;
  name: string;
  code: string | null;
  department: { name: string; university_id: number };
};

export default function RegisterPage({
  universities,
  programs,
}: {
  universities: UniversityOption[];
  programs: ProgramOption[];
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  const { data, setData, post, processing, errors } = useForm({
    name: "",
    email: "",
    university_id: "",
    program_id: "",
    role: "student",
    password: "",
    password_confirmation: "",
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    post("/register", {
      onSuccess: () => toast.success("Account created successfully. Welcome to InternTrack!"),
      onError: (errors) =>
        toast.error(Object.values(errors).join(" ") || "Unable to create your account."),
    });
  };
  const availablePrograms = programs.filter(
    (program) => String(program.department.university_id) === data.university_id,
  );

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#f3f6f0] px-4 py-6 dark:bg-[#101710] sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 -top-32 size-96 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-20 size-[30rem] rounded-full bg-lime-400/10 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-7xl">
        <Card className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-2xl shadow-emerald-950/10">
          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
            <CardContent className="p-6 sm:p-9 lg:p-12">
              <div className="mb-7">
                <BrandLogo variant="auto" size="md" />

                <h1 className="mt-8 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Create your account
                </h1>

                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  Set up your student access and get ready for your internship journey.
                </p>
              </div>

              <form onSubmit={submit} className="space-y-4">
                {Object.keys(errors).length > 0 && (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
                  >
                    <p className="font-semibold">Please correct the following:</p>
                    <ul className="mt-1 list-inside list-disc space-y-0.5">
                      {Object.entries(errors).map(([field, message]) => (
                        <li key={field}>{message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] p-4">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <GraduationCap className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Student account</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Public sign-up is for students. Supervisor and administrator access is
                      provisioned by authorized staff.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="university_id">Your university</Label>
                  <select
                    id="university_id"
                    value={data.university_id}
                    onChange={(event) => {
                      setData("university_id", event.target.value);
                      setData("program_id", "");
                    }}
                    required
                    aria-invalid={Boolean(errors.university_id)}
                    aria-describedby={errors.university_id ? "university_id-error" : undefined}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select your university</option>
                    {universities.map((university) => (
                      <option key={university.id} value={university.id}>
                        {university.name}
                      </option>
                    ))}
                  </select>
                  {errors.university_id && (
                    <p id="university_id-error" className="text-xs text-destructive">
                      {errors.university_id}
                    </p>
                  )}
                  {universities.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No active universities are available for registration yet.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="program_id">Your program</Label>
                  <select
                    id="program_id"
                    value={data.program_id}
                    onChange={(event) => setData("program_id", event.target.value)}
                    required
                    disabled={!data.university_id || availablePrograms.length === 0}
                    aria-invalid={Boolean(errors.program_id)}
                    aria-describedby={errors.program_id ? "program_id-error" : undefined}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {data.university_id ? "Select your program" : "Choose a university first"}
                    </option>
                    {availablePrograms.map((program) => (
                      <option key={program.id} value={program.id}>
                        {program.name}
                        {program.department.name ? ` — ${program.department.name}` : ""}
                      </option>
                    ))}
                  </select>
                  {errors.program_id && (
                    <p id="program_id-error" className="text-xs text-destructive">
                      {errors.program_id}
                    </p>
                  )}
                  {data.university_id && availablePrograms.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No active programs are available at this university yet.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">Full name</Label>
                  <div className="relative">
                    <UserRound
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="name"
                      type="text"
                      value={data.name}
                      onChange={(e) => setData("name", e.target.value)}
                      required
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "name-error" : undefined}
                      placeholder="Enter your full name"
                      className="h-11 w-full rounded-xl pl-10 shadow-sm"
                      autoComplete="name"
                    />
                  </div>

                  {errors.name && (
                    <p id="name-error" className="text-xs text-destructive">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="email"
                      type="email"
                      value={data.email}
                      onChange={(e) => setData("email", e.target.value)}
                      required
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? "email-error" : undefined}
                      placeholder="you@example.com"
                      className="h-11 w-full rounded-xl pl-10 shadow-sm"
                      autoComplete="email"
                    />
                  </div>

                  {errors.email && (
                    <p id="email-error" className="text-xs text-destructive">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <LockKeyhole
                        aria-hidden="true"
                        className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={data.password}
                        onChange={(e) => setData("password", e.target.value)}
                        required
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? "password-error" : undefined}
                        placeholder="Create a password"
                        className="h-11 w-full rounded-xl pl-10 pr-11 shadow-sm"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p id="password-error" className="text-xs text-destructive">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password_confirmation">Confirm password</Label>
                    <div className="relative">
                      <LockKeyhole
                        aria-hidden="true"
                        className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="password_confirmation"
                        type={showPasswordConfirmation ? "text" : "password"}
                        value={data.password_confirmation}
                        onChange={(e) => setData("password_confirmation", e.target.value)}
                        required
                        aria-invalid={Boolean(errors.password_confirmation)}
                        aria-describedby={
                          errors.password_confirmation ? "password_confirmation-error" : undefined
                        }
                        placeholder="Confirm your password"
                        className="h-11 w-full rounded-xl pl-10 pr-11 shadow-sm"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswordConfirmation(!showPasswordConfirmation)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                        aria-label={
                          showPasswordConfirmation ? "Hide confirmation" : "Show confirmation"
                        }
                      >
                        {showPasswordConfirmation ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    {errors.password_confirmation && (
                      <p id="password_confirmation-error" className="text-xs text-destructive">
                        {errors.password_confirmation}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  type="submit"
                  className="h-12 w-full rounded-xl text-sm font-semibold shadow-lg shadow-primary/15"
                  disabled={processing || !data.role || universities.length === 0}
                >
                  {processing ? "Creating your account..." : "Create student account"}
                  {!processing && <ArrowRight className="ml-2 size-4" />}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-primary hover:underline">
                    Sign in
                  </Link>
                </p>

                <div className="flex items-center justify-center gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-primary" />
                  Your account is linked to your selected university.
                </div>
              </form>
            </CardContent>

            <div className="relative hidden min-h-[700px] overflow-hidden bg-[#10231a] lg:block">
              <img
                src="/images/auth-3d-scene.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08130c] via-[#08130c]/65 to-[#08130c]/10" />
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-transparent" />
              <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">
                <div className="inline-flex w-fit items-center gap-2 text-xs font-medium text-white/90">
                  <span className="size-2 rounded-full bg-lime-400 shadow-[0_0_12px_rgba(163,230,53,0.8)]" />
                  Your next chapter starts here
                </div>
                <div className="max-w-lg text-white">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">
                    Learn by doing
                  </p>
                  <h2 className="font-display text-4xl font-bold leading-tight xl:text-5xl">
                    Turn your studies into real-world experience.
                  </h2>
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-white/75">
                    Keep your university, logbook, milestones, and supervisors connected throughout
                    your attachment.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/75">
                    <span>
                      University-linked
                    </span>
                    <span>
                      Student-first
                    </span>
                    <span>
                      Secure access
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          InternTrack · Accredited University &amp; Host Organization Portal
        </p>
      </div>
    </div>
  );
}
