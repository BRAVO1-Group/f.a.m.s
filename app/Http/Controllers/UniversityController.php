<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\University;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class UniversityController extends Controller
{
    public function index(Request $request)
    {
        $this->authorizeSystemManagement($request);

        return Inertia::render('admin/universities', [
            'universities' => University::withCount(['departments', 'admins'])
                ->latest()
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorizeSystemManagement($request);
        $this->normalizeWorkspaceCode($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('universities', 'code')],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'website' => ['nullable', 'url', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'country' => ['required', 'string', 'max:100'],
            'admin_name' => ['required', 'string', 'max:255'],
            'admin_email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'admin_password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);

        DB::transaction(function () use ($validated) {
            $university = University::create([
                'name' => $validated['name'],
                'code' => strtoupper($validated['code']),
                'email' => $validated['email'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'website' => $validated['website'] ?? null,
                'address' => $validated['address'] ?? null,
                'country' => $validated['country'],
                'status' => 'active',
            ]);

            $admin = User::create([
                'name' => $validated['admin_name'],
                'email' => $validated['admin_email'],
                'password' => $validated['admin_password'],
                'university_id' => $university->id,
                'email_verified_at' => now(),
            ]);

            $roleId = Role::where('slug', 'uni_admin')->value('id');
            abort_unless($roleId, 500, 'University administrator role is not configured.');
            $admin->roles()->attach($roleId);
        });

        return back()->with('success', 'University workspace and administrator created.');
    }

    public function update(Request $request, University $university)
    {
        $this->authorizeSystemManagement($request);
        $this->normalizeWorkspaceCode($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('universities', 'code')->ignore($university->id),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'website' => ['nullable', 'url', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'country' => ['required', 'string', 'max:100'],
        ]);

        $university->update([
            ...$validated,
            'code' => strtoupper($validated['code']),
        ]);

        return back()->with('success', 'University workspace updated.');
    }

    public function updateStatus(Request $request, University $university)
    {
        $this->authorizeSystemManagement($request);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['active', 'suspended'])],
        ]);

        $university->update(['status' => $validated['status']]);

        return back()->with(
            'success',
            $university->status === 'active'
                ? 'University workspace reactivated.'
                : 'University workspace suspended.'
        );
    }

    private function authorizeSystemManagement(Request $request): void
    {
        abort_unless(
            $request->user()->roles()
                ->where('slug', 'system_admin')
                ->whereHas(
                    'permissions',
                    fn ($query) => $query->where('slug', 'universities:manage')
                )
                ->exists(),
            403,
            'Only the system administrator can manage university workspaces.'
        );
    }

    private function normalizeWorkspaceCode(Request $request): void
    {
        $code = $request->input('code');

        if (is_string($code)) {
            $request->merge(['code' => strtoupper($code)]);
        }
    }
}
