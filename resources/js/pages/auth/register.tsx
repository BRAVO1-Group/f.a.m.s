import { useState, type FormEvent } from "react";
import { Link, useForm } from "@inertiajs/react";
import { Eye, EyeOff, GraduationCap, UserRound, Mail, LockKeyhole, ArrowRight } from "lucide-react";

import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type UniversityOption = { id: number; name: string };

export default function RegisterPage({ universities }: { universities: UniversityOption[] }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  const { data, setData, post, processing, errors } = useForm({
    name: "",
    email: "",
    university_id: "",
    role: "student",
    password: "",
    password_confirmation: "",
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    post("/register", {
      onSuccess: () => {
        window.location.href = "/dashboard";
      },
    });
  };
  return (
    <div className="min-h-screen bg-muted/40 px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto w-full max-w-6xl">
        <Card className="overflow-hidden border-0 shadow-elevated">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            {/* LEFT SIDE: REGISTRATION FORM */}
            <CardContent className="p-6 sm:p-8 lg:p-10">
              <div className="mb-7">
                <BrandLogo variant="auto" size="md" />

                <h1 className="mt-7 text-3xl font-bold tracking-tight">Create your account</h1>

                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Join InternTrack and get started with your internship journey.
                </p>
              </div>

              <form onSubmit={submit} className="space-y-5">
                {Object.keys(errors).length > 0 && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
                  >
                    <p className="font-semibold">Please correct the following:</p>
                    <ul className="mt-1 list-inside list-disc">
                      {Object.entries(errors).map(([field, message]) => (
                        <li key={field}>{message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-background">
                    <GraduationCap className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Student account</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Public registration is for students. Supervisor and administrator accounts are
                      provisioned by authorized staff.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="university_id">University</Label>
                  <select
                    id="university_id"
                    value={data.university_id}
                    onChange={(event) => setData("university_id", event.target.value)}
                    required
                    aria-invalid={Boolean(errors.university_id)}
                    aria-describedby={errors.university_id ? "university_id-error" : undefined}
                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                </div>

                {/* FULL NAME */}
                <div className="space-y-2">
                  <Label htmlFor="name">Full name</Label>

                  <div className="relative">
                    <Input
                      id="name"
                      type="text"
                      value={data.name}
                      onChange={(e) => setData("name", e.target.value)}
                      required
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "name-error" : undefined}
                      placeholder="Enter your full name"
                      className="h-11 w-full pl-10"
                      autoComplete="name"
                    />
                  </div>

                  {errors.name && (
                    <p id="name-error" className="text-xs text-destructive">
                      {errors.name}
                    </p>
                  )}
                </div>

                {/* EMAIL */}
                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>

                  <div className="relative">
                    <Input
                      id="email"
                      type="email"
                      value={data.email}
                      onChange={(e) => setData("email", e.target.value)}
                      required
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? "email-error" : undefined}
                      placeholder="you@example.com"
                      className="h-11 w-full pl-10"
                      autoComplete="email"
                    />
                  </div>

                  {errors.email && (
                    <p id="email-error" className="text-xs text-destructive">
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* PASSWORD */}
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>

                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={data.password}
                      onChange={(e) => setData("password", e.target.value)}
                      required
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={errors.password ? "password-error" : undefined}
                      placeholder="Create a password"
                      className="h-11 w-full pl-10 pr-11"
                      autoComplete="new-password"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {errors.password && (
                    <p id="password-error" className="text-xs text-destructive">
                      {errors.password}
                    </p>
                  )}
                </div>

                {/* CONFIRM PASSWORD */}
                <div className="space-y-2">
                  <Label htmlFor="password_confirmation">Confirm password</Label>

                  <div className="relative">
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
                      className="h-11 w-full pl-10 pr-11"
                      autoComplete="new-password"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPasswordConfirmation(!showPasswordConfirmation)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Toggle confirmation password visibility"
                    >
                      {showPasswordConfirmation ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {errors.password_confirmation && (
                    <p id="password_confirmation-error" className="text-xs text-destructive">
                      {errors.password_confirmation}
                    </p>
                  )}
                </div>

                {/* SUBMIT */}
                <Button type="submit" className="h-11 w-full" disabled={processing || !data.role}>
                  {processing ? "Creating account..." : "Create account"}

                  {!processing && <ArrowRight className="ml-2 h-4 w-4" />}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-primary hover:underline">
                    Sign in
                  </Link>
                </p>
              </form>
            </CardContent>

            {/* RIGHT SIDE: IMAGE */}
            <div className="relative hidden min-h-[750px] lg:block">
              <img
                src="/images/auth-3d-scene.jpg"
                alt="InternTrack registration"
                className="absolute inset-0 h-full w-full object-cover"
              />

              <div className="absolute inset-0 bg-black/50" />

              <div className="relative z-10 flex h-full flex-col justify-end p-12 text-white">
                <div className="max-w-md">
                  <h2 className="text-3xl font-bold leading-tight">
                    Your internship journey starts here.
                  </h2>

                  <p className="mt-4 text-sm leading-relaxed text-white/80">
                    Connect students, supervisors and universities through one modern internship
                    management platform.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* FOOTER */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Accredited University & Host Organization Portal
        </p>
      </div>
    </div>
  );
}
