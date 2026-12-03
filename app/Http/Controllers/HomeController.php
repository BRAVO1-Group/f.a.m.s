<?php

namespace App\Http\Controllers;

use App\Models\Evaluation;
use App\Models\HostSupervisorVerificationRequest;
use App\Models\Logbook;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use App\Models\University;
use App\Support\UniversityTenant;
use Inertia\Inertia;

class HomeController extends Controller
{
    // Public pages

    public function welcome()
    {
        return Inertia::render('welcome');
    }

    public function login()
    {
        return Inertia::render('auth/login');
    }

    public function walkthrough()
    {
        return Inertia::render('walkthrough');
    }

    public function mentorOnboard()
    {
        return Inertia::render('auth/mentor-onboard');
    }


    public function register()
    {
        return Inertia::render('auth/register');
    }

    // Main application pages

    public function dashboard()
    {
        return redirect()->route('dashboard');
    }

    public function profile()
    {
        $user = auth()->user();
        $student = $user?->student;
        $activePlacement = null;

        if ($student) {
            $student->loadMissing(['program.department.university']);
            $activePlacement = $student->placements()
                ->with([
                    'organization',
                    'supervisor.user',
                    'universitySupervisor.user',
                    'universitySupervisor.university',
                ])
                ->latest()
                ->first();
        }

        return Inertia::render('profile', [
            'studentProfile' => $student,
            'activePlacement' => $activePlacement,
        ]);
    }

    public function students()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(
            in_array($role, ['supervisor', 'university_supervisor', 'org_admin', 'uni_admin'], true),
            403
        );

        $relations = [
            'user',
            'program.department.university',
            'placements.organization',
            'placements.supervisor.user',
            'placements.universitySupervisor.user',
            'placements.logbooks',
            'attendances',
        ];

        $programs = collect();
        $registeredStudentAccounts = collect();
        if ($role === 'uni_admin') {
            $programs = UniversityTenant::programs($user)
                ->with('department')
                ->where('status', 'active')
                ->whereHas('department', fn ($query) => $query->where('status', 'active'))
                ->orderBy('name')
                ->get();
            $registeredStudentAccounts = User::query()
                ->where('university_id', UniversityTenant::idFor($user))
                ->whereHas('roles', fn ($query) => $query->where('slug', 'student'))
                ->whereDoesntHave('student')
                ->whereNotNull('registration_program_id')
                ->with('registrationProgram.department')
                ->latest()
                ->get(['id', 'name', 'email', 'registration_program_id', 'created_at']);
        }

        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $supervisorId = $user->supervisor()->value('id') ?? -1;
            $assignedPlacement = fn ($query) => $query->where($assignmentColumn, $supervisorId);
            $relations = [
                ...$relations,
                'placements' => $assignedPlacement,
                'placements.organization',
                'placements.supervisor.user',
                'placements.universitySupervisor.user',
                'placements.logbooks',
                'attendances' => fn ($query) => $query->whereHas('placement', $assignedPlacement),
            ];
            $query = Student::with($relations)->whereHas('placements', $assignedPlacement);
        } elseif ($role === 'uni_admin') {
            $query = UniversityTenant::students($user)->with($relations);
        } elseif ($role === 'org_admin') {
            $query = Student::with($relations)->whereHas(
                'placements',
                fn ($placementQuery) => $placementQuery->where('organization_id', $user->organization_id ?? -1)
            );
        } else {
            abort(403);
        }

        $students = $query->latest()->get();
        $supervisor = $user->supervisor()
            ->with(['organization', 'university'])
            ->first();

        return Inertia::render('admin/students', [
            'students' => $students,
            'registeredStudentAccounts' => $registeredStudentAccounts,
            'supervisor' => $supervisor,
            'programs' => $programs,
        ]);
    }

    public function studentDetail(string $id)
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(
            in_array($role, ['supervisor', 'university_supervisor', 'org_admin', 'uni_admin'], true),
            403
        );

        $relations = [
            'user',
            'program.department.university',
            'placements.organization',
            'placements.supervisor.user',
            'placements.universitySupervisor.user',
            'placements.logbooks' => fn ($q) => $q->latest('log_date'),
            'attendances' => fn ($q) => $q->latest('attendance_date'),
            'evaluations.supervisor.user',
        ];
        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $supervisorId = $user->supervisor()->value('id') ?? -1;
            $assignedPlacement = fn ($query) => $query->where($assignmentColumn, $supervisorId);
            $relations = [
                ...$relations,
                'placements' => $assignedPlacement,
                'placements.organization',
                'placements.supervisor.user',
                'placements.universitySupervisor.user',
                'placements.logbooks' => fn ($q) => $q->latest('log_date'),
                'attendances' => fn ($q) => $q
                    ->whereHas('placement', $assignedPlacement)
                    ->latest('attendance_date'),
                'evaluations' => fn ($q) => $q->whereHas('placement', $assignedPlacement),
                'evaluations.supervisor.user',
            ];
            $query = Student::with($relations)->whereHas('placements', $assignedPlacement);
        } elseif ($role === 'uni_admin') {
            $query = UniversityTenant::students($user)->with($relations);
        } elseif ($role === 'org_admin') {
            $query = Student::with($relations)->whereHas(
                'placements',
                fn ($placementQuery) => $placementQuery->where('organization_id', $user->organization_id ?? -1)
            );
        } else {
            abort(403);
        }

        $student = $query->where(function ($studentQuery) use ($id) {
            $studentQuery->where('id', $id)
                ->orWhere('student_number', $id)
                ->orWhere('user_id', $id);
        })->firstOrFail();

        return Inertia::render('admin/student-detail', [
            'studentId' => $id,
            'student' => $student,
        ]);
    }

    public function supervisors()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(in_array($role, ['uni_admin', 'org_admin'], true), 403);
        $this->authorizePermission($user, 'supervisors:create');

        $supervisorQuery = Supervisor::with([
            'user',
            'organization',
            'university',
            'placements.student.user',
            'universityPlacements.student.user',
        ]);
        if ($role === 'uni_admin') {
            $universityPlacements = UniversityTenant::placements($user);
            $supervisorQuery->where(function ($query) use ($user, $universityPlacements) {
                $query->where('university_id', UniversityTenant::idFor($user))
                    ->orWhereIn('id', (clone $universityPlacements)
                        ->whereNotNull('supervisor_id')
                        ->select('supervisor_id'))
                    ->orWhereIn('id', (clone $universityPlacements)
                        ->whereNotNull('university_supervisor_id')
                        ->select('university_supervisor_id'));
            });
        } elseif ($role === 'org_admin') {
            $supervisorQuery->where('organization_id', $user->organization_id ?? -1);
        }
        $supervisors = $supervisorQuery->latest()->get();

        $verificationRequests = $role === 'uni_admin'
            ? HostSupervisorVerificationRequest::with([
                'student.user',
                'prospectiveCompany',
            ])
                ->where('university_id', UniversityTenant::idFor($user))
                ->where('status', 'pending')
                ->latest()
                ->get()
            : collect();

        $organizationQuery = Organization::where('status', 'active');
        $universityQuery = University::where('status', 'active');
        if ($role === 'org_admin') {
            $organizationQuery->whereKey($user->organization_id ?? -1);
        }
        if ($role === 'uni_admin') {
            $universityQuery->whereKey($user->university_id ?? -1);
        }
        $organizations = $organizationQuery->get();
        $universities = $universityQuery->get();

        return Inertia::render('admin/supervisors', [
            'supervisors' => $supervisors,
            'verificationRequests' => $verificationRequests,
            'organizations' => $organizations,
            'universities' => $universities,
        ]);
    }

    public function placements()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(
            in_array($role, ['org_admin', 'uni_admin'], true),
            403
        );

        $placementsQuery = Placement::with([
            'student.user',
            'organization',
            'prospectiveCompany',
            'supervisor.user',
            'universitySupervisor.user',
            'logbooks',
        ]);
        $studentsQuery = Student::with('user', 'program.department.university');
        $supervisorsQuery = Supervisor::with(['user', 'organization', 'university']);
        if ($role === 'uni_admin') {
            $placementsQuery->whereIn('id', UniversityTenant::placements($user)->select('id'));
            $studentsQuery = UniversityTenant::students($user)
                ->with('user', 'program.department.university');
            $supervisorsQuery->where(function ($query) use ($user) {
                $query->where('type', 'organization')
                    ->orWhere('university_id', UniversityTenant::idFor($user));
            });
        } elseif ($role === 'org_admin') {
            $placementsQuery->where('organization_id', $user->organization_id ?? -1);
            $studentsQuery->whereHas(
                'placements',
                fn ($query) => $query->where('organization_id', $user->organization_id ?? -1)
            );
            $supervisorsQuery->where('organization_id', $user->organization_id ?? -1);
        }

        $placements = $placementsQuery->latest()->get();
        $students = $studentsQuery->get();
        $supervisors = $supervisorsQuery->get();
        $organizations = Organization::query()
            ->where('status', 'active')
            ->orWhereIn('id', $placements->pluck('organization_id'))
            ->get();

        return Inertia::render('admin/placements', [
            'placements' => $placements,
            'students' => $students,
            'supervisors' => $supervisors,
            'organizations' => $organizations,
        ]);
    }

    public function assignments()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless($role === 'uni_admin', 403);
        $this->authorizePermission($user, 'supervisors:assign');

        $placementsQuery = UniversityTenant::placements($user);
        $assignments = $placementsQuery->with([
            'student.user',
            'student.program.department.university',
            'organization',
            'supervisor.user',
            'supervisor.organization',
            'universitySupervisor.user',
            'universitySupervisor.university',
        ])->latest()->get();

        $students = UniversityTenant::students($user)->with('user')->get();
        $supervisors = Supervisor::with(['user', 'organization', 'university'])
            ->where(function ($query) use ($user, $placementsQuery) {
                $query->where('university_id', UniversityTenant::idFor($user))
                    ->orWhereIn('id', (clone $placementsQuery)
                        ->whereNotNull('supervisor_id')
                        ->select('supervisor_id'));
            })
            ->get();

        return Inertia::render('admin/assignments', [
            'assignments' => $assignments,
            'students' => $students,
            'supervisors' => $supervisors,
        ]);
    }

    public function attendance()
    {
        $user = auth()->user();
        $student = $user?->student ?? Student::with('placements')->first();
        $activePlacement = $student?->placements()->with(['organization', 'supervisor.user'])->latest()->first();
        $attendance = $student ? $student->attendances()->latest('attendance_date')->get() : collect();

        return Inertia::render('attendance', [
            'attendance' => $attendance,
            'activePlacement' => $activePlacement,
            'student' => $student?->load('user'),
        ]);
    }

    public function logbook()
    {
        $user = auth()->user();
        $student = $user?->student ?? Student::with('placements')->first();
        $activePlacement = $student?->placements()->with(['organization', 'supervisor.user'])->latest()->first();
        
        $logbooks = $activePlacement
            ? $activePlacement->logbooks()->latest('log_date')->get()
            : ($student ? Logbook::whereHas('placement', fn ($q) => $q->where('student_id', $student->id))->latest('log_date')->get() : collect());

        return Inertia::render('logbook', [
            'logbooks' => $logbooks,
            'activePlacement' => $activePlacement,
            'student' => $student?->load('user'),
        ]);
    }

    public function milestones()
    {
        return Inertia::render('milestones');
    }

    public function review()
    {
        $user = auth()->user();
        $supervisor = $user?->supervisor;
        $role = DashboardController::primaryRole($user?->roles()->pluck('slug') ?? []);

        $placementsQuery = Placement::with([
            'student.user',
            'organization',
            'supervisor.user',
            'universitySupervisor.user',
            'logbooks' => fn ($q) => $q->latest('log_date'),
        ]);

        $assignmentColumn = match ($role) {
            'supervisor' => 'supervisor_id',
            'university_supervisor' => 'university_supervisor_id',
            default => null,
        };
        $placements = $assignmentColumn
            ? $placementsQuery->where($assignmentColumn, $supervisor?->id ?? -1)->get()
            : $placementsQuery->get();

        $logbooks = $placements->flatMap(function ($p) {
            return $p->logbooks->map(function ($l) use ($p) {
                return [
                    'id' => (string) $l->id,
                    'placement_id' => $l->placement_id,
                    'student_id' => (string) $p->student_id,
                    'student_name' => $p->student?->user?->name ?? 'Student',
                    'student_reg' => $p->student?->student_number ?? 'REG-001',
                    'company' => $p->organization?->name ?? 'Placement Org',
                    'department' => $p->organization?->industry ?? 'Engineering',
                    'activity_date' => $l->log_date ? $l->log_date->format('Y-m-d') : date('Y-m-d'),
                    'arrival_time' => '08:30',
                    'departure_time' => '17:00',
                    'title' => substr($l->activities, 0, 50) . (strlen($l->activities) > 50 ? '...' : ''),
                    'description' => $l->activities,
                    'tools_used' => $l->skills_learned ?? 'Development Tools',
                    'skills_gained' => $l->skills_learned ?? 'Technical skills',
                    'challenges' => $l->challenges ?? 'None reported',
                    'solutions' => 'Addressed during sprint',
                    'status' => $l->status,
                    'supervisor_comments' => $l->supervisor_comments,
                    'hours_worked' => $l->hours_worked,
                ];
            });
        })->values();

        $students = $placements->map(fn ($p) => [
            'studentId' => (string) $p->student_id,
            'name' => $p->student?->user?->name ?? 'Student',
            'regNo' => $p->student?->student_number ?? 'REG-001',
            'company' => $p->organization?->name ?? 'Placement Org',
        ])->unique('studentId')->values();

        return Inertia::render('review', [
            'logbooks' => $logbooks,
            'students' => $students,
        ]);
    }

    public function evaluations()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(
            in_array($role, ['supervisor', 'university_supervisor', 'org_admin', 'uni_admin'], true),
            403
        );

        $query = Evaluation::with([
            'student.user',
            'supervisor.user',
            'placement.organization',
        ]);
        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $query->whereIn('placement_id', Placement::where(
                $assignmentColumn,
                $user->supervisor()->value('id') ?? -1
            )->select('id'));
        } elseif ($role === 'uni_admin') {
            $query->whereIn('student_id', UniversityTenant::students($user)->select('id'));
        } elseif ($role === 'org_admin') {
            $query->whereHas(
                'placement',
                fn ($placementQuery) => $placementQuery->where('organization_id', $user->organization_id ?? -1)
            );
        }
        $evaluations = $query->latest()->get();

        $studentQuery = $role === 'uni_admin'
            ? UniversityTenant::students($user)->with('user', 'placements.organization')
            : Student::with('user', 'placements.organization');
        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $studentQuery->whereIn('id', Placement::where(
                $assignmentColumn,
                $user->supervisor()->value('id') ?? -1
            )->select('student_id'));
        } elseif ($role === 'org_admin') {
            $studentQuery->whereHas(
            'placements',
            fn ($placementQuery) => $placementQuery->where('organization_id', $user->organization_id ?? -1)
            );
        }
        $cohort = $studentQuery->get()->map(fn ($s) => [
            'studentId' => (string) $s->id,
            'name' => $s->user?->name ?? 'Student',
            'regNo' => $s->student_number,
            'company' => $s->placements->first()?->organization?->name ?? 'Internship Partner',
        ]);

        return Inertia::render('evaluations', [
            'evaluations' => $evaluations,
            'cohort' => $cohort,
        ]);
    }

    public function reports()
    {
        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        if ($role === 'student') {
            $studentId = $user->student?->id;
            $placements = Placement::where('student_id', $studentId ?? -1);
            $placementIds = (clone $placements)->pluck('id');
            $logbooks = Logbook::whereIn('placement_id', $placementIds);
            $supervisorIds = (clone $placements)
                ->get(['supervisor_id', 'university_supervisor_id'])
                ->flatMap(fn ($placement) => [
                    $placement->supervisor_id,
                    $placement->university_supervisor_id,
                ])
                ->filter()
                ->unique();

            return Inertia::render('reports', [
                'stats' => [
                    'totalStudents' => $studentId ? 1 : 0,
                    'totalPlacements' => (clone $placements)->count(),
                    'activePlacements' => (clone $placements)->where('status', 'active')->count(),
                    'totalLogbooks' => (clone $logbooks)->count(),
                    'approvedLogbooks' => (clone $logbooks)->where('status', 'approved')->count(),
                    'submittedLogbooks' => (clone $logbooks)->where('status', 'submitted')->count(),
                    'totalSupervisors' => Supervisor::whereIn('id', $supervisorIds)->count(),
                    'avgHours' => round((float) (clone $logbooks)->avg('hours_worked'), 1),
                ],
            ]);
        }

        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $placements = Placement::where(
                $assignmentColumn,
                $user->supervisor()->value('id') ?? -1
            );
            $placementIds = (clone $placements)->pluck('id');
            $logbooks = Logbook::whereIn('placement_id', $placementIds);

            return Inertia::render('reports', [
                'stats' => [
                    'totalStudents' => (clone $placements)->distinct('student_id')->count('student_id'),
                    'totalPlacements' => (clone $placements)->count(),
                    'activePlacements' => (clone $placements)->where('status', 'active')->count(),
                    'totalLogbooks' => (clone $logbooks)->count(),
                    'approvedLogbooks' => (clone $logbooks)->where('status', 'approved')->count(),
                    'submittedLogbooks' => (clone $logbooks)->where('status', 'submitted')->count(),
                    'totalSupervisors' => Supervisor::whereKey(
                        $user->supervisor()->value('id') ?? -1
                    )->count(),
                    'avgHours' => round((float) (clone $logbooks)->avg('hours_worked'), 1),
                ],
            ]);
        }

        abort_unless(in_array($role, ['uni_admin', 'org_admin'], true), 403);
        $placements = $role === 'uni_admin'
            ? UniversityTenant::placements($user)
            : Placement::where('organization_id', $user->organization_id ?? -1);
        $placementIds = (clone $placements)->pluck('id');
        $logbooks = Logbook::whereIn('placement_id', $placementIds);
        $totalStudents = (clone $placements)->distinct('student_id')->count('student_id');
        $totalPlacements = (clone $placements)->count();
        $activePlacements = (clone $placements)->where('status', 'active')->count();
        $totalLogbooks = (clone $logbooks)->count();
        $approvedLogbooks = (clone $logbooks)->where('status', 'approved')->count();
        $submittedLogbooks = (clone $logbooks)->where('status', 'submitted')->count();
        $totalSupervisors = $role === 'uni_admin'
            ? UniversityTenant::supervisors($user)->count()
            : Supervisor::where('organization_id', $user->organization_id ?? -1)->count();
        $avgHours = (clone $logbooks)->avg('hours_worked') ?? 8.0;

        return Inertia::render('reports', [
            'stats' => [
                'totalStudents' => $totalStudents,
                'totalPlacements' => $totalPlacements,
                'activePlacements' => $activePlacements,
                'totalLogbooks' => $totalLogbooks,
                'approvedLogbooks' => $approvedLogbooks,
                'submittedLogbooks' => $submittedLogbooks,
                'totalSupervisors' => $totalSupervisors,
                'avgHours' => round((float) $avgHours, 1),
            ],
        ]);
    }

    public function roles()
    {
        $user = auth()->user();
        abort_unless(
            $user->roles()->where('slug', 'system_admin')->exists(),
            403,
            'Only the system administrator can manage the RBAC matrix.'
        );
        $this->authorizePermission($user, 'rbac:manage');

        return Inertia::render('admin/rbac');
    }

    private function authorizePermission(User $user, string $permission): void
    {
        $allowed = $user->roles()
            ->whereHas('permissions', fn ($query) => $query->where('slug', $permission))
            ->exists();

        abort_unless($allowed, 403, 'You are not allowed to access this page.');
    }
}
