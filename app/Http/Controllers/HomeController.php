<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\Evaluation;
use App\Models\Logbook;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Program;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use App\Models\University;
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
        $relations = [
            'user',
            'program.department.university',
            'placements.organization',
            'placements.supervisor.user',
            'placements.universitySupervisor.user',
            'placements.logbooks',
            'attendances',
        ];

        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        $programs = collect();
        if (in_array($role, ['uni_admin', 'system_admin'], true)) {
            $programQuery = Program::with('department')->where('status', 'active');
            if ($role === 'uni_admin') {
                $programQuery->whereHas(
                    'department',
                    fn ($query) => $query->where('university_id', $user->university_id)
                );
            }
            $programs = $programQuery->orderBy('name')->get();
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
        } else {
            $query = Student::with($relations);
        }

        $students = $query->latest()->get();
        $supervisor = $user->supervisor()
            ->with(['organization', 'university'])
            ->first();

        return Inertia::render('admin/students', [
            'students' => $students,
            'supervisor' => $supervisor,
            'programs' => $programs,
        ]);
    }

    public function studentDetail(string $id)
    {
        $user = auth()->user();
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
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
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
        } else {
            $query = Student::with($relations);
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
        $this->authorizePermission(auth()->user(), 'supervisors:create');

        $supervisors = Supervisor::with([
            'user',
            'organization',
            'university',
            'placements.student.user',
            'universityPlacements.student.user',
        ])->latest()->get();

        $user = auth()->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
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
            'organizations' => $organizations,
            'universities' => $universities,
        ]);
    }

    public function placements()
    {
        abort_unless(
            in_array(
                DashboardController::primaryRole(auth()->user()->roles()->pluck('slug')),
                ['org_admin', 'uni_admin', 'system_admin'],
                true
            ),
            403
        );

        $placements = Placement::with([
            'student.user',
            'organization',
            'supervisor.user',
            'universitySupervisor.user',
            'logbooks',
        ])->latest()->get();

        $students = Student::with('user', 'program.department.university')->get();
        $supervisors = Supervisor::with(['user', 'organization', 'university'])->get();
        $organizations = Organization::where('status', 'active')->get();

        return Inertia::render('admin/placements', [
            'placements' => $placements,
            'students' => $students,
            'supervisors' => $supervisors,
            'organizations' => $organizations,
        ]);
    }

    public function assignments()
    {
        $this->authorizePermission(auth()->user(), 'supervisors:assign');

        $assignments = Placement::with([
            'student.user',
            'student.program.department.university',
            'organization',
            'supervisor.user',
            'supervisor.organization',
            'universitySupervisor.user',
            'universitySupervisor.university',
        ])->latest()->get();

        $students = Student::with('user')->get();
        $supervisors = Supervisor::with(['user', 'organization', 'university'])->get();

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
        }
        $evaluations = $query->latest()->get();

        $studentQuery = Student::with('user', 'placements.organization');
        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $studentQuery->whereIn('id', Placement::where(
                $assignmentColumn,
                $user->supervisor()->value('id') ?? -1
            )->select('student_id'));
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

        $totalStudents = Student::count();
        $totalPlacements = Placement::count();
        $activePlacements = Placement::where('status', 'active')->count();
        $totalLogbooks = Logbook::count();
        $approvedLogbooks = Logbook::where('status', 'approved')->count();
        $submittedLogbooks = Logbook::where('status', 'submitted')->count();
        $totalSupervisors = Supervisor::count();
        $avgHours = Logbook::avg('hours_worked') ?? 8.0;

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
        $this->authorizePermission(auth()->user(), 'rbac:manage');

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
