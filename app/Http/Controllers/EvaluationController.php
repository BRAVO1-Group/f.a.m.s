<?php

namespace App\Http\Controllers;

use App\Models\Evaluation;
use App\Models\Placement;
use App\Models\Student;
use Illuminate\Http\Request;

class EvaluationController extends Controller
{
    public function store(Request $request)
    {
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

        if (! $student) {
            $student = Student::first();
        }

        $activePlacement = $student?->placements()->latest()->first();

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
            'supervisor_id' => $request->user()?->supervisor?->id ?? $activePlacement?->supervisor_id,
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
        $evaluation->delete();

        return $request->wantsJson()
            ? response()->json(['deleted' => true])
            : back()->with('success', 'Evaluation deleted successfully.');
    }
}
