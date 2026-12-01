<?php

namespace App\Actions\Fortify;

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules;

    public function create(array $input): User
    {
        Validator::make($input, [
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
                Rule::in(['student', 'supervisor', 'uni_admin']),
            ],
            'university_id' => [
                'required',
                Rule::exists('universities', 'id')->where('status', 'active'),
            ],
            'password' => $this->passwordRules(),
        ])->validate();

        return DB::transaction(function () use ($input) {
            $role = Role::where('slug', $input['role'])->firstOrFail();

            $user = User::create([
                'name' => $input['name'],
                'email' => $input['email'],
                'university_id' => $input['university_id'],
                'password' => Hash::make($input['password']),
            ]);

            $user->roles()->attach($role->id);

            return $user;
        });
    }
}
