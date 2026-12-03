<?php

namespace App\Http\Controllers;

use App\Models\HostSupervisorVerificationRequest;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Role;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use Illuminate\Auth\Passwords\PasswordBroker;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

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

    public function submitPlacementConfirmation(Request $request)
    {
        $student = $this->studentFor($request);
        $studentUniversityId = $student->program()
            ->with('department')
            ->first()?->department?->university_id;

        abort_unless(
            $studentUniversityId
                && (int) $request->user()->university_id === (int) $studentUniversityId,
            403,
            'Your student profile must belong to your university before confirming a placement.'
        );

        $validated = $request->validate([
            'prospective_company_id' => [
                'required',
                Rule::exists('prospective_companies', 'id')
                    ->where(fn ($query) => $query->where('student_id', $student->id)),
            ],
            'position' => ['required', 'string', 'max:255'],
            'start_date' => ['required', 'date', 'after_or_equal:today'],
            'days_per_week' => ['required', 'integer', 'min:1', 'max:7'],
            'duration_months' => ['required', 'integer', 'min:1', 'max:60'],
            'acceptance_letter' => [
                'required',
                'file',
                'mimes:pdf,png,jpg,jpeg,doc,docx',
                'max:10240',
            ],
        ]);

        $storedPath = null;

        try {
            DB::transaction(function () use (
                $student,
                $validated,
                $request,
                &$storedPath
            ) {
                $lockedStudent = Student::query()
                    ->lockForUpdate()
                    ->findOrFail($student->id);

                if ($lockedStudent->placements()->whereIn('status', ['pending', 'active'])->exists()) {
                    throw ValidationException::withMessages([
                        'prospective_company_id' => 'You already have a pending or active placement.',
                    ]);
                }

                $company = $lockedStudent->prospectiveCompanies()
                    ->whereKey($validated['prospective_company_id'])
                    ->firstOrFail();
                $organization = Organization::query()
                    ->whereRaw('LOWER(name) = ?', [$company->normalized_name])
                    ->first();

                if (! $organization) {
                    $organization = Organization::create([
                        'name' => $company->name,
                        'industry' => $company->industry,
                        'address' => $company->city,
                        'status' => 'pending',
                    ]);
                }

                $storedPath = $request->file('acceptance_letter')
                    ->store('placement-confirmations');
                if (! $storedPath) {
                    throw new RuntimeException('Could not store the uploaded placement confirmation letter.');
                }

                $startDate = Carbon::parse($validated['start_date'])->startOfDay();
                $endDate = $startDate->copy()->addMonthsNoOverflow((int) $validated['duration_months']);
                $requiredDays = (int) round(
                    $startDate->diffInDays($endDate) * (int) $validated['days_per_week'] / 7
                );

                Placement::create([
                    'student_id' => $lockedStudent->id,
                    'organization_id' => $organization->id,
                    'prospective_company_id' => $company->id,
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $endDate->toDateString(),
                    'days_per_week' => $validated['days_per_week'],
                    'duration_months' => $validated['duration_months'],
                    'required_days' => $requiredDays,
                    'status' => 'active',
                    'description' => trim($validated['position']),
                    'acceptance_letter_path' => $storedPath,
                    'student_confirmed_at' => now(),
                ]);
            });
        } catch (Throwable $exception) {
            if ($storedPath) {
                Storage::disk()->delete($storedPath);
            }

            throw $exception;
        }

        return back()->with(
            'success',
            'Your confirmed placement was added to the University Admin accreditation queue.'
        );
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

        $hasConfirmedPlacement = $student->placements()
            ->where('prospective_company_id', $validated['prospective_company_id'])
            ->where('status', 'active')
            ->exists();
        if (! $hasConfirmedPlacement) {
            throw ValidationException::withMessages([
                'prospective_company_id' => 'Confirm your placement before submitting a host supervisor.',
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

            $verifiedSupervisorId = null;
            if ($validated['status'] === 'approved') {
                if (User::where('email', $lockedRequest->email)->exists()) {
                    throw ValidationException::withMessages([
                        'email' => 'An account with this email already exists. Resolve the existing account before verification.',
                    ]);
                }

                $placement = Placement::query()
                    ->where('student_id', $lockedRequest->student_id)
                    ->where('prospective_company_id', $lockedRequest->prospective_company_id)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->first();

                if (! $placement) {
                    throw ValidationException::withMessages([
                        'prospective_company_id' => 'The student must have an active placement at this company before verification.',
                    ]);
                }
                if ($placement->supervisor_id) {
                    throw ValidationException::withMessages([
                        'email' => 'This placement already has a host supervisor assigned.',
                    ]);
                }

                $supervisorRoleId = Role::where('slug', 'supervisor')->value('id');
                abort_unless($supervisorRoleId, 500, 'Supervisor role is not configured.');

                $supervisorUser = User::create([
                    'name' => $lockedRequest->supervisor_name,
                    'email' => $lockedRequest->email,
                    'password' => Str::password(48),
                    'email_verified_at' => now(),
                    'organization_id' => $placement->organization_id,
                ]);
                $supervisorUser->roles()->syncWithoutDetaching([$supervisorRoleId]);

                $supervisor = Supervisor::create([
                    'user_id' => $supervisorUser->id,
                    'type' => 'organization',
                    'organization_id' => $placement->organization_id,
                    'job_title' => $lockedRequest->job_title,
                    'phone' => $lockedRequest->phone,
                    'status' => 'active',
                ]);

                $placement->update(['supervisor_id' => $supervisor->id]);
                $verifiedSupervisorId = $supervisor->id;

                $resetStatus = Password::sendResetLink(['email' => $supervisorUser->email]);
                if ($resetStatus !== PasswordBroker::RESET_LINK_SENT) {
                    throw ValidationException::withMessages([
                        'email' => 'The supervisor account was not created because a password setup email could not be sent.',
                    ]);
                }
            }

            $lockedRequest->update([
                'status' => $validated['status'],
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'verified_supervisor_id' => $verifiedSupervisorId,
                'review_note' => isset($validated['review_note'])
                    ? trim($validated['review_note'])
                    : null,
            ]);
        });

        return back()->with(
            'success',
            $validated['status'] === 'approved'
                ? 'Host supervisor verified and account created.'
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
