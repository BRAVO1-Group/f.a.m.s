<?php

namespace App\Http\Controllers;

use App\Models\Organization;
use App\Models\Role;
use App\Models\Supervisor;
use App\Models\User;
use App\Support\UniversityTenant;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\DB;

class SupervisorController extends Controller
{
    public function index(Request $request)
    {
        $role = DashboardController::primaryRole($request->user()->roles()->pluck('slug'));
        abort_unless(in_array($role, ['uni_admin', 'org_admin'], true), 403);
        $supervisors = Supervisor::with(['user', 'organization', 'university']);
        if ($role === 'uni_admin') {
            $supervisors = UniversityTenant::supervisors($request->user())
                ->with(['user', 'organization', 'university']);
        } else {
            $supervisors->where('organization_id', $request->user()->organization_id ?? -1);
        }

        return response()->json([
            'supervisors' => $supervisors->latest()->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'type' => ['nullable', 'in:organization,university'],
            'organization_id' => ['nullable', 'exists:organizations,id'],
            'organization_name' => ['nullable', 'string', 'max:255'],
            'university_id' => ['nullable', 'required_if:type,university', 'exists:universities,id'],
            'job_title' => ['nullable', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);

        $type = $validated['type'] ?? 'organization';
        $organizationId = $validated['organization_id'] ?? null;
        if ($type === 'organization' && ! $organizationId && empty($validated['organization_name'])) {
            throw ValidationException::withMessages([
                'organization_id' => 'Select or provide the host organization.',
            ]);
        }
        $this->authorizeManagement($request, $type, $organizationId, $validated['university_id'] ?? null);

        $supervisor = DB::transaction(function () use ($validated, $type, $organizationId) {
            $universityId = $type === 'university' ? $validated['university_id'] : null;
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => 'InternTrack@2026!',
                'email_verified_at' => now(),
                'university_id' => $universityId,
            ]);

            $roleId = Role::where('slug', $type === 'university' ? 'university_supervisor' : 'supervisor')
                ->value('id');
            abort_unless($roleId, 500, 'Supervisor role is not configured.');
            $user->roles()->syncWithoutDetaching([$roleId]);

            if ($type === 'organization' && ! $organizationId && ! empty($validated['organization_name'])) {
                $org = Organization::firstOrCreate(
                    ['name' => $validated['organization_name']],
                    ['industry' => 'Technology & Operations', 'status' => 'active']
                );
                $organizationId = $org->id;
            }

            return Supervisor::create([
                'user_id' => $user->id,
                'type' => $type,
                'organization_id' => $type === 'organization' ? $organizationId : null,
                'university_id' => $universityId,
                'job_title' => $validated['job_title'] ?? 'Host Field Supervisor',
                'department' => $validated['department'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'status' => $validated['status'] ?? 'active',
            ]);
        });

        return $request->wantsJson()
            ? response()->json(['supervisor' => $supervisor->load(['user', 'organization', 'university'])], 201)
            : back()->with('success', 'Supervisor account provisioned successfully.');
    }

    public function update(Request $request, string $id)
    {
        $supervisor = Supervisor::with('user')->findOrFail($id);
        $this->authorizeManagement($request, $supervisor->type, $supervisor->organization_id, $supervisor->university_id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users', 'email')->ignore($supervisor->user_id)],
            'job_title' => ['nullable', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);

        DB::transaction(function () use ($supervisor, $validated) {
            if ($supervisor->user && (isset($validated['name']) || isset($validated['email']))) {
                $supervisor->user->update(array_filter([
                    'name' => $validated['name'] ?? null,
                    'email' => $validated['email'] ?? null,
                ]));
            }

            $supervisor->update(array_intersect_key($validated, array_flip([
                'job_title',
                'department',
                'phone',
                'status',
            ])));
        });

        return $request->wantsJson()
            ? response()->json(['supervisor' => $supervisor->fresh(['user', 'organization', 'university'])])
            : back()->with('success', 'Supervisor updated successfully.');
    }

    public function destroy(Request $request, string $id)
    {
        $supervisor = Supervisor::findOrFail($id);
        $this->authorizeManagement($request, $supervisor->type, $supervisor->organization_id, $supervisor->university_id);
        $supervisor->delete();

        return $request->wantsJson()
            ? response()->json(['deleted' => true])
            : back()->with('success', 'Supervisor removed successfully.');
    }

    private function authorizeManagement(
        Request $request,
        string $type,
        ?int $organizationId,
        ?int $universityId
    ): void {
        $user = $request->user();
        $role = DashboardController::primaryRole($user->roles()->pluck('slug'));
        abort_unless(in_array($role, ['uni_admin', 'org_admin'], true), 403);

        $canCreate = $user->roles()
            ->whereHas('permissions', fn ($query) => $query->where('slug', 'supervisors:create'))
            ->exists();
        abort_unless($canCreate, 403, 'You are not allowed to manage supervisor accounts.');

        if ($role === 'org_admin') {
            abort_unless(
                $type === 'organization'
                && $organizationId !== null
                && (int) $organizationId === (int) $user->organization_id,
                403,
                'You can manage only supervisors from your organization.'
            );
        }

        if ($role === 'uni_admin' && $type === 'university') {
            abort_unless(
                $universityId !== null
                && (int) $universityId === (int) $user->university_id,
                403,
                'You can manage only supervisors from your university.'
            );
        }

        if ($role === 'uni_admin' && $type !== 'university') {
            abort(403, 'University administrators can manage only their university supervisors.');
        }
    }
}
