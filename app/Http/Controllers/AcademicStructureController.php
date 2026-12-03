<?php

namespace App\Http\Controllers;

use App\Models\Department;
use App\Models\Program;
use App\Support\UniversityTenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class AcademicStructureController extends Controller
{
    public function index(Request $request)
    {
        $universityId = $this->authorizeManagement($request);

        return Inertia::render('admin/academic-structure', [
            'departments' => Department::query()
                ->where('university_id', $universityId)
                ->with(['programs' => fn ($query) => $query->orderBy('name')])
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function storeDepartment(Request $request)
    {
        $universityId = $this->authorizeManagement($request);
        $this->normalizeCode($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('departments', 'code')
                    ->where(fn ($query) => $query->where('university_id', $universityId)),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        Department::create([
            ...$validated,
            'university_id' => $universityId,
            'status' => 'active',
        ]);

        return back()->with('success', 'Department created.');
    }

    public function updateDepartment(Request $request, int $departmentId)
    {
        $universityId = $this->authorizeManagement($request);
        $department = Department::where('university_id', $universityId)
            ->whereKey($departmentId)
            ->firstOrFail();
        $this->normalizeCode($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('departments', 'code')
                    ->where(fn ($query) => $query->where('university_id', $universityId))
                    ->ignore($department->id),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $department->update($validated);

        return back()->with('success', 'Department updated.');
    }

    public function updateDepartmentStatus(Request $request, int $departmentId)
    {
        $universityId = $this->authorizeManagement($request);
        $department = Department::where('university_id', $universityId)
            ->whereKey($departmentId)
            ->firstOrFail();

        $validated = $request->validate([
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ]);

        $department->update($validated);

        return back()->with(
            'success',
            $department->status === 'active' ? 'Department activated.' : 'Department deactivated.'
        );
    }

    public function storeProgram(Request $request)
    {
        $universityId = $this->authorizeManagement($request);
        $this->normalizeCode($request);

        $validated = $request->validate([
            'department_id' => [
                'required',
                'integer',
                Rule::exists('departments', 'id')
                    ->where('university_id', $universityId)
                    ->where('status', 'active'),
            ],
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('programs', 'code')
                    ->where(fn ($query) => $query->where('department_id', $request->input('department_id'))),
            ],
            'award' => ['required', 'string', 'max:100'],
            'duration_years' => ['required', 'integer', 'min:1', 'max:10'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        Program::create([
            ...$validated,
            'status' => 'active',
        ]);

        return back()->with('success', 'Program created.');
    }

    public function updateProgram(Request $request, int $programId)
    {
        $universityId = $this->authorizeManagement($request);
        $program = Program::whereHas(
            'department',
            fn ($query) => $query->where('university_id', $universityId)
        )->whereKey($programId)->firstOrFail();
        $this->normalizeCode($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('programs', 'code')
                    ->where(fn ($query) => $query->where('department_id', $program->department_id))
                    ->ignore($program->id),
            ],
            'award' => ['required', 'string', 'max:100'],
            'duration_years' => ['required', 'integer', 'min:1', 'max:10'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $program->update($validated);

        return back()->with('success', 'Program updated.');
    }

    public function updateProgramStatus(Request $request, int $programId)
    {
        $universityId = $this->authorizeManagement($request);
        $program = Program::whereHas(
            'department',
            fn ($query) => $query->where('university_id', $universityId)
        )->whereKey($programId)->firstOrFail();

        $validated = $request->validate([
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ]);

        if ($validated['status'] === 'active') {
            abort_unless(
                $program->department()->where('status', 'active')->exists(),
                422,
                'Activate the department before activating its programs.'
            );
        }

        $program->update($validated);

        return back()->with(
            'success',
            $program->status === 'active' ? 'Program activated.' : 'Program deactivated.'
        );
    }

    private function authorizeManagement(Request $request): int
    {
        $user = $request->user();
        abort_unless(
            $user && DashboardController::primaryRole($user->roles()->pluck('slug')) === 'uni_admin',
            403,
            'Only University Admins can manage departments and programs.'
        );

        return (int) UniversityTenant::idFor($user);
    }

    private function normalizeCode(Request $request): void
    {
        $code = $request->input('code');

        if (is_string($code)) {
            $request->merge(['code' => strtoupper($code)]);
        }
    }
}
