<?php

namespace App\Http\Controllers;

use App\Models\Placement;
use App\Models\Supervisor;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AssignmentController extends Controller
{
    public function index()
    {
        return response()->json([
            'assignments' => Placement::with([
                'student.user',
                'student.program.department.university',
                'organization',
                'supervisor.user',
                'universitySupervisor.user',
            ])->latest()->get(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorizeAssignment($request);

        $validated = $request->validate([
            'placement_id' => ['nullable', 'required_without:student_id', 'exists:placements,id'],
            'student_id' => ['nullable', 'required_without:placement_id', 'exists:students,id'],
            'supervisor_id' => ['nullable', 'required_without:university_supervisor_id', 'exists:supervisors,id'],
            'university_supervisor_id' => ['nullable', 'required_without:supervisor_id', 'exists:supervisors,id'],
        ]);

        $placement = ! empty($validated['placement_id'])
            ? Placement::findOrFail($validated['placement_id'])
            : Placement::where('student_id', $validated['student_id'])->latest()->firstOrFail();

        $this->updateAssignment($placement, $validated);

        return $request->wantsJson()
            ? response()->json(['assignment' => $placement->fresh([
                'student.user',
                'organization',
                'supervisor.user',
                'universitySupervisor.user',
            ])])
            : back()->with('success', 'Supervisor assigned to student placement.');
    }

    public function update(Request $request, string $id)
    {
        $this->authorizeAssignment($request);
        $placement = Placement::findOrFail($id);

        $validated = $request->validate([
            'supervisor_id' => ['sometimes', 'nullable', 'exists:supervisors,id'],
            'university_supervisor_id' => ['sometimes', 'nullable', 'exists:supervisors,id'],
        ]);

        $this->updateAssignment($placement, $validated);

        return $request->wantsJson()
            ? response()->json(['assignment' => $placement->fresh([
                'student.user',
                'organization',
                'supervisor.user',
                'universitySupervisor.user',
            ])])
            : back()->with('success', 'Supervisor pairing updated.');
    }

    public function destroy(Request $request, string $id)
    {
        $this->authorizeAssignment($request);
        $placement = Placement::findOrFail($id);
        $placement->update(['supervisor_id' => null]);

        return $request->wantsJson()
            ? response()->json(['unassigned' => true])
            : back()->with('success', 'Supervisor unassigned from placement.');
    }

    private function authorizeAssignment(Request $request): void
    {
        $canAssign = $request->user()->roles()
            ->whereHas('permissions', fn ($query) => $query->where('slug', 'supervisors:assign'))
            ->exists();

        abort_unless($canAssign, 403, 'You are not allowed to assign supervisors.');
    }

    private function updateAssignment(Placement $placement, array $validated): void
    {
        $updates = [];

        if (array_key_exists('supervisor_id', $validated)) {
            $supervisor = $validated['supervisor_id']
                ? Supervisor::findOrFail($validated['supervisor_id'])
                : null;

            if ($supervisor && (
                $supervisor->type !== 'organization'
                || (int) $supervisor->organization_id !== (int) $placement->organization_id
            )) {
                throw ValidationException::withMessages([
                    'supervisor_id' => 'Choose a field supervisor from this placement organization.',
                ]);
            }

            $updates['supervisor_id'] = $supervisor?->id;
        }

        if (array_key_exists('university_supervisor_id', $validated)) {
            $supervisor = $validated['university_supervisor_id']
                ? Supervisor::findOrFail($validated['university_supervisor_id'])
                : null;
            $studentUniversityId = $placement->student()
                ->with('program.department')
                ->first()?->program?->department?->university_id;

            if ($supervisor && (
                $supervisor->type !== 'university'
                || ! $studentUniversityId
                || (int) $supervisor->university_id !== (int) $studentUniversityId
            )) {
                throw ValidationException::withMessages([
                    'university_supervisor_id' => 'Choose a university supervisor from the student’s university.',
                ]);
            }

            $updates['university_supervisor_id'] = $supervisor?->id;
        }

        $placement->update($updates);
    }
}
