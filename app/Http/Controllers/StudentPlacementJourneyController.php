<?php

namespace App\Http\Controllers;

use App\Models\HostSupervisorVerificationRequest;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StudentPlacementJourneyController extends Controller
{
    public function storeCompany(Request $request)
    {
        $student = $this->studentFor($request);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'industry' => ['required', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:255'],
        ]);
        $normalizedName = strtolower(trim($validated['name']));

        if ($student->prospectiveCompanies()->where('normalized_name', $normalizedName)->exists()) {
            throw ValidationException::withMessages([
                'name' => 'You have already added this company.',
            ]);
        }

        $nextOrder = ((int) $student->prospectiveCompanies()->max('sort_order')) + 1;
        $student->prospectiveCompanies()->create([
            ...$validated,
            'name' => trim($validated['name']),
            'normalized_name' => $normalizedName,
            'city' => filled($validated['city'] ?? null) ? trim($validated['city']) : null,
            'sort_order' => $nextOrder,
        ]);

        return back()->with('success', 'Prospective company added.');
    }

    public function submitSupervisorVerification(Request $request)
    {
        $student = $this->studentFor($request);
        $user = $request->user();
        $studentUniversityId = $student->program()
            ->with('department')
            ->first()?->department?->university_id;

        abort_unless(
            $studentUniversityId
                && (int) $user->university_id === (int) $studentUniversityId,
            403,
            'Your student profile must belong to your university before submitting a supervisor.'
        );

        $validated = $request->validate([
            'prospective_company_id' => [
                'required',
                Rule::exists('prospective_companies', 'id')
                    ->where(fn ($query) => $query->where('student_id', $student->id)),
            ],
            'name' => ['required', 'string', 'max:255'],
            'job_title' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:50'],
        ]);

        $duplicateExists = HostSupervisorVerificationRequest::query()
            ->where('student_id', $student->id)
            ->where('prospective_company_id', $validated['prospective_company_id'])
            ->whereIn('status', ['pending', 'approved'])
            ->exists();

        if ($duplicateExists) {
            throw ValidationException::withMessages([
                'email' => 'A supervisor for this company has already been submitted for verification.',
            ]);
        }

        HostSupervisorVerificationRequest::create([
            'university_id' => $studentUniversityId,
            'student_id' => $student->id,
            'prospective_company_id' => $validated['prospective_company_id'],
            'supervisor_name' => trim($validated['name']),
            'job_title' => trim($validated['job_title']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => trim($validated['phone']),
        ]);

        return back()->with('success', 'Host supervisor details sent to the University Admin for verification.');
    }

    public function reviewSupervisorVerification(Request $request, HostSupervisorVerificationRequest $verificationRequest)
    {
        $user = $request->user();
        abort_unless(
            DashboardController::primaryRole($user->roles()->pluck('slug')) === 'uni_admin',
            403,
            'Only University Admins can verify host supervisors.'
        );
        abort_unless(
            (int) $user->university_id === (int) $verificationRequest->university_id,
            404
        );

        $canManageSupervisors = $user->roles()
            ->whereHas('permissions', fn ($query) => $query->where('slug', 'supervisors:create'))
            ->exists();
        abort_unless($canManageSupervisors, 403, 'You are not allowed to verify supervisors.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected'])],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($verificationRequest, $validated, $user) {
            $lockedRequest = HostSupervisorVerificationRequest::query()
                ->lockForUpdate()
                ->findOrFail($verificationRequest->id);

            abort_unless($lockedRequest->status === 'pending', 422, 'This request has already been reviewed.');

            $lockedRequest->update([
                'status' => $validated['status'],
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'review_note' => isset($validated['review_note'])
                    ? trim($validated['review_note'])
                    : null,
            ]);
        });

        return back()->with(
            'success',
            $validated['status'] === 'approved'
                ? 'Host supervisor verified.'
                : 'Host supervisor request rejected.'
        );
    }

    private function studentFor(Request $request): Student
    {
        abort_unless(
            DashboardController::primaryRole($request->user()->roles()->pluck('slug')) === 'student',
            403,
            'Only students can submit placement journey details.'
        );

        return $request->user()->student()->firstOrFail();
    }
}
