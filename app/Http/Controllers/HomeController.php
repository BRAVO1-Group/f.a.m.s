<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\Evaluation;
use App\Models\Logbook;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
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
            $student->loadMissing(['university', 'department', 'program']);
            $activePlacement = $student->placements()
                ->with(['organization', 'supervisor.user'])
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
        $students = Student::with([
            'user',
            'program.department.university',
            'placements.organization',
            'placements.supervisor.user',
            'placements.logbooks',
            'attendances',
        ])->latest()->get();

        return Inertia::render('admin/students', [
            'students' => $students,
        ]);
    }

    public function studentDetail(string $id)
    {
        $student = Student::with([
            'user',
            'program.department.university',
            'placements.organization',
            'placements.supervisor.user',
            'placements.logbooks' => fn ($q) => $q->latest('log_date'),
            'attendances' => fn ($q) => $q->latest('attendance_date'),
            'evaluations.supervisor.user',
        ])->where('id', $id)
          ->orWhere('student_number', $id)
          ->orWhere('user_id', $id)
          ->first();

        if (! $student && is_numeric($id)) {
            $student = Student::find($id);
        }

        if (! $student) {
            $student = Student::with([
                'user',
                'program.department.university',
                'placements.organization',
                'placements.supervisor.user',
                'placements.logbooks' => fn ($q) => $q->latest('log_date'),
                'attendances' => fn ($q) => $q->latest('attendance_date'),
                'evaluations.supervisor.user',
            ])->first();
        }

        return Inertia::render('admin/student-detail', [
            'studentId' => $id,
            'student' => $student,
        ]);
    }

    public function supervisors()
    {
        $supervisors = Supervisor::with([
            'user',
            'organization',
            'placements.student.user',
        ])->latest()->get();

        $organizations = Organization::where('status', 'active')->get();

        return Inertia::render('admin/supervisors', [
            'supervisors' => $supervisors,
            'organizations' => $organizations,
        ]);
    }

    public function placements()
    {
        $placements = Placement::with([
            'student.user',
            'organization',
            'supervisor.user',
            'logbooks',
        ])->latest()->get();

        $students = Student::with('user')->get();
        $supervisors = Supervisor::with('user')->get();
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
        $assignments = Placement::with([
            'student.user',
            'organization',
            'supervisor.user',
        ])->latest()->get();

        $students = Student::with('user')->get();
        $supervisors = Supervisor::with('user')->get();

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

        $placementsQuery = Placement::with([
            'student.user',
            'organization',
            'supervisor.user',
            'logbooks' => fn ($q) => $q->latest('log_date'),
        ]);

        if ($supervisor) {
            $placements = $placementsQuery->where('supervisor_id', $supervisor->id)->get();
            if ($placements->isEmpty()) {
                $placements = Placement::with([
                    'student.user',
                    'organization',
                    'supervisor.user',
                    'logbooks' => fn ($q) => $q->latest('log_date'),
                ])->get();
            }
        } else {
            $placements = $placementsQuery->get();
        }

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
        $evaluations = Evaluation::with([
            'student.user',
            'supervisor.user',
            'placement.organization',
        ])->latest()->get();

        $cohort = Student::with('user', 'placements.organization')->get()->map(fn ($s) => [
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
        return Inertia::render('admin/rbac');
    }
}
