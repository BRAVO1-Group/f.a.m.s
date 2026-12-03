<?php

namespace App\Actions\Fortify;

use App\Models\Role;
use App\Models\Program;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules;

    public function create(array $input): User
    {
        $validated = Validator::make($input, [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique(User::class),
            ],
            'role' => [
                'required',
                'string',
                Rule::in(['student']),
            ],
            'university_id' => [
                'required',
                Rule::exists('universities', 'id')->where('status', 'active'),
            ],
            'program_id' => ['required', 'integer', 'exists:programs,id'],
            'password' => $this->passwordRules(),
        ])->validate();

        $programBelongsToUniversity = Program::query()
            ->whereKey($validated['program_id'])
            ->where('status', 'active')
            ->whereHas('department', fn ($query) => $query
                ->where('university_id', $validated['university_id'])
                ->where('status', 'active'))
            ->exists();

        if (!$programBelongsToUniversity) {
            throw ValidationException::withMessages([
                'program_id' => 'Choose an active program at your selected university.',
            ]);
        }

        return DB::transaction(function () use ($validated) {
            $role = Role::where('slug', $validated['role'])->firstOrFail();

            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'university_id' => $validated['university_id'],
                'registration_program_id' => $validated['program_id'],
                'password' => Hash::make($validated['password']),
            ]);

            $user->roles()->attach($role->id);

            return $user;
        });
    }
}
