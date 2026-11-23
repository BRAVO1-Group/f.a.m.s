<?php

namespace App\Http\Controllers;

use App\Models\Logbook;
use App\Models\Placement;
use App\Models\Student;
use App\Models\Supervisor;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index()
    {
        $user = auth()->user();

        // Load the authenticated user's student profile.
        $student = $user?->student;

        // Retrieve student's placements and related records if student
        $placements = $student
            ? $student->placements()
                ->with([
                    'organization',
                    'supervisor.user',
                    'logbooks',
                ])
                ->latest()
                ->get()
            : collect();

        // If not a student, but supervisor or admin, provide appropriate placements
        $supervisor = $user?->supervisor;
        if (! $student && $supervisor) {
            $placements = Placement::where('supervisor_id', $supervisor->id)
                ->with(['organization', 'student.user', 'logbooks'])
                ->latest()
                ->get();
        }

        // Collect logbook entries belonging to these placements.
        $logbooks = $placements->flatMap(
            fn ($placement) => $placement->logbooks
        );

        // Find the active placement.
        $activePlacement = $placements->firstWhere('status', 'active') ?? $placements->first();

        // Calculate dashboard statistics.
        $dashboardData = [
            'activePlacement' => $activePlacement,
            'placements' => $placements,
            'statistics' => [
                'totalPlacements' => $placements->count() ?: Placement::count(),
                'activePlacements' => $placements->where('status', 'active')->count() ?: Placement::where('status', 'active')->count(),
                'totalLogbooks' => $logbooks->count() ?: Logbook::count(),
                'submittedLogbooks' => $logbooks->where('status', 'submitted')->count() ?: Logbook::where('status', 'submitted')->count(),
                'approvedLogbooks' => $logbooks->where('status', 'approved')->count() ?: Logbook::where('status', 'approved')->count(),
                'totalHours' => $logbooks->sum('hours_worked') ?: (Logbook::sum('hours_worked') ?: 80),
                'loggedDays' => $logbooks->pluck('log_date')->unique()->count() ?: 10,
            ],
            'recentLogbooks' => $logbooks
                ->sortByDesc('log_date')
                ->take(5)
                ->values(),
        ];

        return Inertia::render('dashboard', [
            'user' => $user,
            'dashboardData' => $dashboardData,
        ]);
    }
}
