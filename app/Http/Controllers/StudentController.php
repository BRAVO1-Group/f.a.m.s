<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use App\Support\UniversityTenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{
    public function index()
    {
        $this->authorizeManagement();
        $user = auth()->user();

        return response()->json([
            'students' => UniversityTenant::students($user)
                ->with(['user', 'program', 'placements.organization'])
                ->latest()
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorizeManagement();
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'student_number' => ['required', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:50'],
            'year_of_study' => ['nullable', 'integer', 'min:1', 'max:6'],
            'program_id' => ['required', 'exists:programs,id'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);
        abort_unless(
            UniversityTenant::programs($user)
                ->whereKey($validated['program_id'])
                ->where('status', 'active')
                ->whereHas('department', fn ($query) => $query->where('status', 'active'))
                ->exists(),
            422,
            'Select an active program from your university workspace.'
        );

        $universityId = UniversityTenant::idFor($user);
        $student = DB::transaction(function () use ($validated, $universityId) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => 'InternTrack@2026!',
                'email_verified_at' => now(),
                'university_id' => $universityId,
            ]);

            $roleId = Role::where('slug', 'student')->value('id');
            if ($roleId) {
                $user->roles()->syncWithoutDetaching([$roleId]);
            }

            return Student::create([
                'user_id' => $user->id,
                'program_id' => $validated['program_id'],
                'student_number' => $validated['student_number'],
                'phone' => $validated['phone'] ?? null,
                'year_of_study' => $validated['year_of_study'] ?? 3,
                'status' => $validated['status'] ?? 'active',
            ]);
        });

        return $request->wantsJson()
            ? response()->json(['student' => $student->load('user')], 201)
            : back()->with('success', 'Student created successfully.');
    }

    public function completeRegistration(Request $request)
    {
        $this->authorizeManagement();
        $user = $request->user();
        $universityId = UniversityTenant::idFor($user);

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'student_number' => ['required', 'string', 'max:100', 'unique:students,student_number'],
            'phone' => ['nullable', 'string', 'max:50'],
            'year_of_study' => ['nullable', 'integer', 'min:1', 'max:6'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);

        $registeredAccount = User::query()
            ->whereKey($validated['user_id'])
            ->where('university_id', $universityId)
            ->whereHas('roles', fn ($query) => $query->where('slug', 'student'))
            ->whereDoesntHave('student')
            ->whereNotNull('registration_program_id')
            ->firstOrFail();

        $program = UniversityTenant::programs($user)
            ->whereKey($registeredAccount->registration_program_id)
            ->where('status', 'active')
            ->whereHas('department', fn ($query) => $query->where('status', 'active'))
            ->firstOrFail();

        $student = DB::transaction(function () use ($registeredAccount, $program, $validated) {
            $student = Student::create([
                'user_id' => $registeredAccount->id,
                'program_id' => $program->id,
                'student_number' => $validated['student_number'],
                'phone' => $validated['phone'] ?? null,
                'year_of_study' => $validated['year_of_study'] ?? 3,
                'status' => $validated['status'] ?? 'active',
            ]);
            $registeredAccount->update(['registration_program_id' => null]);

            return $student;
        });

        return $request->wantsJson()
            ? response()->json(['student' => $student->load('user')], 201)
            : back()->with('success', 'Student profile linked successfully.');
    }

    public function update(Request $request, string $id)
    {
        $this->authorizeManagement();

        $student = UniversityTenant::students($request->user())
            ->with('user')
            ->whereKey($id)
            ->firstOrFail();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255'],
            'student_number' => ['sometimes', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:50'],
            'year_of_study' => ['nullable', 'integer', 'min:1', 'max:6'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);

        DB::transaction(function () use ($student, $validated) {
            if ($student->user && (isset($validated['name']) || isset($validated['email']))) {
                $student->user->update(array_filter([
                    'name' => $validated['name'] ?? null,
                    'email' => $validated['email'] ?? null,
                ]));
            }

            $student->update(array_intersect_key($validated, array_flip([
                'student_number',
                'phone',
                'year_of_study',
                'status',
            ])));
        });

        return $request->wantsJson()
            ? response()->json(['student' => $student->fresh('user')])
            : back()->with('success', 'Student updated successfully.');
    }

    public function destroy(Request $request, string $id)
    {
        $this->authorizeManagement();

        $student = UniversityTenant::students($request->user())
            ->whereKey($id)
            ->firstOrFail();
        $student->delete();

        return $request->wantsJson()
            ? response()->json(['deleted' => true])
            : back()->with('success', 'Student removed successfully.');
    }

    private function authorizeManagement(): void
    {
        abort_unless(
            in_array(
                DashboardController::primaryRole(auth()->user()->roles()->pluck('slug')),
                ['uni_admin'],
                true
            ),
            403,
            'You are not allowed to manage student accounts.'
        );
    }
}
