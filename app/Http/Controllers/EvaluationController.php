<?php

namespace App\Http\Controllers;

use App\Models\Evaluation;
use App\Models\Student;
use App\Support\UniversityTenant;
use Illuminate\Http\Request;

class EvaluationController extends Controller
{
    public function store(Request $request)
    {
        $this->authorizeGrade($request);

        $validated = $request->validate([
            'student_id' => ['required'],
            'period' => ['required', 'string'],
            'technical' => ['required', 'numeric', 'min:1', 'max:5'],
            'punctuality' => ['required', 'numeric', 'min:1', 'max:5'],
            'communication' => ['required', 'numeric', 'min:1', 'max:5'],
            'problem_solving' => ['required', 'numeric', 'min:1', 'max:5'],
            'recommendation' => ['required', 'string'],
            'comments' => ['required', 'string', 'min:5'],
        ]);

        // Resolve student ID (support both numeric ID and student-1 mock ID format)
        $studentId = $validated['student_id'];
        $student = null;
        if (is_numeric($studentId)) {
            $student = Student::find($studentId);
        } else {
            $student = Student::where('student_number', $studentId)
                ->orWhereHas('user', fn ($q) => $q->where('name', 'like', "%{$studentId}%"))
                ->first();
        }

        abort_if(! $student, 404, 'Student not found.');

        $user = $request->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(
            in_array($role, ['supervisor', 'university_supervisor', 'org_admin', 'uni_admin'], true),
            403
        );
        if ($role === 'uni_admin') {
            UniversityTenant::assertStudent($user, $student);
        }

        $placements = $student->placements()->latest();
        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            $placements->where(
                $assignmentColumn,
                $user->supervisor()->value('id') ?? -1
            );
        } elseif ($role === 'org_admin') {
            $placements->where('organization_id', $user->organization_id ?? -1);
        }
        $activePlacement = $placements->first();
        if (in_array($role, ['supervisor', 'university_supervisor', 'org_admin'], true)) {
            abort_if(! $activePlacement, 404, 'Student is not assigned to you.');
        }

        $t = (float) $validated['technical'];
        $p = (float) $validated['punctuality'];
        $c = (float) $validated['communication'];
        $ps = (float) $validated['problem_solving'];
        $score = round(($t + $p + $c + $ps) / 4, 1);

        $grade = 'A (Distinction)';
        if ($score < 3.0) $grade = 'C (Pass)';
        elseif ($score < 4.0) $grade = 'B (Commendable)';

        $evaluation = Evaluation::create([
            'student_id' => $student->id,
            'supervisor_id' => $user->supervisor?->id ?? $activePlacement?->supervisor_id,
            'placement_id' => $activePlacement?->id,
            'period' => $validated['period'],
            'technical' => $t,
            'punctuality' => $p,
            'communication' => $c,
            'problem_solving' => $ps,
            'score' => $score,
            'grade' => $grade,
            'recommendation' => $validated['recommendation'],
            'comments' => $validated['comments'],
        ]);

        return $request->wantsJson()
            ? response()->json(['evaluation' => $evaluation], 201)
            : back()->with('success', 'Evaluation submitted successfully.');
    }

    public function update(Request $request, string $id)
    {
        $evaluation = Evaluation::findOrFail($id);
        $this->authorizeGrade($request, $evaluation);

        $validated = $request->validate([
            'period' => ['sometimes', 'string'],
            'technical' => ['sometimes', 'numeric', 'min:1', 'max:5'],
            'punctuality' => ['sometimes', 'numeric', 'min:1', 'max:5'],
            'communication' => ['sometimes', 'numeric', 'min:1', 'max:5'],
            'problem_solving' => ['sometimes', 'numeric', 'min:1', 'max:5'],
            'recommendation' => ['sometimes', 'string'],
            'comments' => ['sometimes', 'string', 'min:5'],
        ]);

        $t = (float) ($validated['technical'] ?? $evaluation->technical);
        $p = (float) ($validated['punctuality'] ?? $evaluation->punctuality);
        $c = (float) ($validated['communication'] ?? $evaluation->communication);
        $ps = (float) ($validated['problem_solving'] ?? $evaluation->problem_solving);
        $score = round(($t + $p + $c + $ps) / 4, 1);

        $grade = 'A (Distinction)';
        if ($score < 3.0) $grade = 'C (Pass)';
        elseif ($score < 4.0) $grade = 'B (Commendable)';

        $validated['score'] = $score;
        $validated['grade'] = $grade;

        $evaluation->update($validated);

        return $request->wantsJson()
            ? response()->json(['evaluation' => $evaluation])
            : back()->with('success', 'Evaluation updated successfully.');
    }

    public function destroy(Request $request, string $id)
    {
        $evaluation = Evaluation::findOrFail($id);
        $this->authorizeGrade($request, $evaluation);
        $evaluation->delete();

        return $request->wantsJson()
            ? response()->json(['deleted' => true])
            : back()->with('success', 'Evaluation deleted successfully.');
    }

    private function authorizeGrade(Request $request, ?Evaluation $evaluation = null): void
    {
        $user = $request->user();
        $hasPermission = $user->roles()
            ->whereHas('permissions', fn ($query) => $query->where('slug', 'assessments:grade'))
            ->exists();
        abort_unless($hasPermission, 403, 'You are not allowed to grade assessments.');

        if (! $evaluation) {
            abort_unless(
                DashboardController::primaryRole($user->roles()->pluck('slug')) !== 'system_admin',
                403,
                'System administrators cannot access university assessments.'
            );
            return;
        }

        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless($role !== 'system_admin', 403, 'System administrators cannot access university assessments.');
        if ($role === 'uni_admin') {
            abort_unless(
                UniversityTenant::students($user)->whereKey($evaluation->student_id)->exists(),
                404
            );
        } elseif ($role === 'org_admin') {
            abort_unless(
                $evaluation->placement()
                    ->where('organization_id', $user->organization_id ?? -1)
                    ->exists(),
                404
            );
        }

        if (in_array($role, ['supervisor', 'university_supervisor'], true)) {
            $assignmentColumn = $role === 'university_supervisor'
                ? 'university_supervisor_id'
                : 'supervisor_id';
            abort_unless(
                $evaluation->placement()
                    ->where($assignmentColumn, $user->supervisor()->value('id') ?? -1)
                    ->exists(),
                404
            );
        }
    }
}
