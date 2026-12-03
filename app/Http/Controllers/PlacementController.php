<?php

namespace App\Http\Controllers;

use App\Models\Placement;
use App\Models\Student;
use App\Support\UniversityTenant;
use Illuminate\Support\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PlacementController extends Controller
{
    public function index()
    {
        $this->authorizeManagement();
        $user = auth()->user();

        return response()->json([
            'placements' => $this->visiblePlacements($user)
                ->with(['student.user', 'organization', 'supervisor.user'])
                ->latest()
                ->get(),
        ]);
    }

    public function acceptanceLetter(Request $request, string $id)
    {
        $this->authorizeManagement();

        $placement = $this->visiblePlacements($request->user())
            ->whereKey($id)
            ->firstOrFail();

        abort_unless(
            $placement->acceptance_letter_path
                && Storage::disk()->exists($placement->acceptance_letter_path),
            404
        );

        return Storage::disk()->download($placement->acceptance_letter_path);
    }

    public function store(Request $request)
    {
        $this->authorizeManagement();
        $user = $request->user();

        $validated = $request->validate([
            'student_id' => ['required', 'exists:students,id'],
            'organization_id' => ['required', 'exists:organizations,id'],
            'supervisor_id' => ['nullable', 'exists:supervisors,id'],
            'start_date' => ['required', 'date'],
            'days_per_week' => ['required', 'integer', 'min:1', 'max:7'],
            'duration_months' => ['required', 'integer', 'min:1', 'max:60'],
            'status' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string'],
        ]);
        UniversityTenant::assertStudent(
            $user,
            Student::findOrFail($validated['student_id'])
        );
        $schedule = $this->scheduleForPeriod(
            $validated['start_date'],
            (int) $validated['duration_months'],
            (int) $validated['days_per_week']
        );
        $this->validateFieldSupervisor(
            $validated['supervisor_id'] ?? null,
            (int) $validated['organization_id']
        );

        $placement = Placement::create([
            'student_id' => $validated['student_id'],
            'organization_id' => $validated['organization_id'],
            'supervisor_id' => $validated['supervisor_id'] ?? null,
            'start_date' => $validated['start_date'],
            'end_date' => $schedule['end_date'],
            'days_per_week' => $validated['days_per_week'],
            'duration_months' => $validated['duration_months'],
            'required_days' => $schedule['required_days'],
            'status' => $validated['status'] ?? 'active',
            'description' => $validated['description'] ?? null,
        ]);

        return $request->wantsJson()
            ? response()->json(['placement' => $placement->load(['student.user', 'organization', 'supervisor.user'])], 201)
            : back()->with('success', 'Internship placement created successfully.');
    }

    public function update(Request $request, string $id)
    {
        $this->authorizeManagement();

        $placement = $this->visiblePlacements($request->user())
            ->whereKey($id)
            ->firstOrFail();

        $validated = $request->validate([
            'organization_id' => ['sometimes', 'exists:organizations,id'],
            'supervisor_id' => ['nullable', 'exists:supervisors,id'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['sometimes', 'date', 'after_or_equal:start_date'],
            'days_per_week' => ['sometimes', 'integer', 'min:1', 'max:7'],
            'duration_months' => ['sometimes', 'integer', 'min:1', 'max:60'],
            'status' => ['sometimes', 'string', 'max:50'],
            'description' => ['nullable', 'string'],
        ]);

        $organizationId = (int) ($validated['organization_id'] ?? $placement->organization_id);
        $supervisorId = array_key_exists('supervisor_id', $validated)
            ? $validated['supervisor_id']
            : $placement->supervisor_id;
        $this->validateFieldSupervisor($supervisorId, $organizationId);

        $updates = $validated;
        $startDate = $validated['start_date'] ?? $placement->start_date->toDateString();
        $durationMonths = $validated['duration_months'] ?? $placement->duration_months;
        $daysPerWeek = $validated['days_per_week'] ?? $placement->days_per_week;

        if ($durationMonths !== null && $daysPerWeek !== null) {
            $schedule = $this->scheduleForPeriod(
                $startDate,
                (int) $durationMonths,
                (int) $daysPerWeek
            );
            $updates['start_date'] = $startDate;
            $updates['end_date'] = $schedule['end_date'];
            $updates['duration_months'] = $durationMonths;
            $updates['days_per_week'] = $daysPerWeek;
            $updates['required_days'] = $schedule['required_days'];
        } elseif (isset($validated['end_date'])) {
            $updates['end_date'] = $validated['end_date'];
            if ($daysPerWeek !== null) {
                $updates['required_days'] = $this->workdaysForRange(
                    $startDate,
                    $validated['end_date'],
                    (int) $daysPerWeek
                );
            }
        }

        $placement->update($updates);

        return $request->wantsJson()
            ? response()->json(['placement' => $placement->fresh(['student.user', 'organization', 'supervisor.user'])])
            : back()->with('success', 'Placement updated successfully.');
    }

    public function destroy(Request $request, string $id)
    {
        $this->authorizeManagement();

        $placement = $this->visiblePlacements($request->user())
            ->whereKey($id)
            ->firstOrFail();
        $placement->delete();

        return $request->wantsJson()
            ? response()->json(['deleted' => true])
            : back()->with('success', 'Placement deleted successfully.');
    }

    private function validateFieldSupervisor(?int $supervisorId, int $organizationId): void
    {
        if (! $supervisorId) {
            return;
        }

        $supervisor = \App\Models\Supervisor::findOrFail($supervisorId);
        abort_if(
            $supervisor->type !== 'organization'
            || (int) $supervisor->organization_id !== $organizationId,
            422,
            'Choose a field supervisor from this placement organization.'
        );
    }

    private function authorizeManagement(): void
    {
        abort_unless(
            in_array(
                DashboardController::primaryRole(auth()->user()->roles()->pluck('slug')),
                ['org_admin', 'uni_admin'],
                true
            ),
            403,
            'You are not allowed to manage placements.'
        );
    }

    private function visiblePlacements(\App\Models\User $user)
    {
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));

        if ($role === 'uni_admin') {
            return UniversityTenant::placements($user);
        }

        return Placement::query()->where(
            'organization_id',
            $role === 'org_admin' ? ($user->organization_id ?? -1) : -1
        );
    }

    private function scheduleForPeriod(string $startDate, int $durationMonths, int $daysPerWeek): array
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = $start->copy()->addMonthsNoOverflow($durationMonths);

        return [
            'end_date' => $end->toDateString(),
            'required_days' => $this->workdaysForRange(
                $start->toDateString(),
                $end->toDateString(),
                $daysPerWeek
            ),
        ];
    }

    private function workdaysForRange(string $startDate, string $endDate, int $daysPerWeek): int
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->startOfDay();
        $calendarDays = $start->diffInDays($end);

        return (int) round($calendarDays * $daysPerWeek / 7);
    }
}
