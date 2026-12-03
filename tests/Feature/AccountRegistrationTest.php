<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Department;
use App\Models\Program;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccountRegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_registration_page_is_available(): void
    {
        $this->get('/register')->assertOk();
    }

    public function test_students_can_register_for_an_active_university(): void
    {
        $university = University::create([
            'name' => 'Test University',
            'code' => 'TEST-UNI',
            'status' => 'active',
        ]);
        $department = Department::create([
            'university_id' => $university->id,
            'name' => 'Computing',
            'code' => 'COMP',
            'status' => 'active',
        ]);
        $program = Program::create([
            'department_id' => $department->id,
            'name' => 'Computer Science',
            'code' => 'CS',
            'award' => 'BSc',
            'duration_years' => 4,
            'status' => 'active',
        ]);

        $response = $this->post('/register', [
            'name' => 'Student Registrant',
            'email' => 'student@example.com',
            'role' => 'student',
            'university_id' => $university->id,
            'program_id' => $program->id,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

        $user = User::where('email', 'student@example.com')->firstOrFail();

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertSame($university->id, $user->university_id);
        $this->assertSame($program->id, $user->registration_program_id);
        $this->assertDatabaseMissing('students', ['user_id' => $user->id]);
        $this->assertTrue(Hash::check('Password123!', $user->password));
        $this->assertDatabaseHas('role_user', [
            'user_id' => $user->id,
            'role_id' => Role::where('slug', 'student')->value('id'),
        ]);

        $this->post('/logout')->assertRedirect();
        $this->post('/login', [
            'email' => 'STUDENT@example.com',
            'password' => 'Password123!',
        ])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_students_cannot_select_a_program_from_another_university(): void
    {
        $universityA = University::create([
            'name' => 'University A',
            'code' => 'UNI-A',
            'status' => 'active',
        ]);
        $universityB = University::create([
            'name' => 'University B',
            'code' => 'UNI-B',
            'status' => 'active',
        ]);
        $department = Department::create([
            'university_id' => $universityB->id,
            'name' => 'Computing',
            'code' => 'COMP',
            'status' => 'active',
        ]);
        $program = Program::create([
            'department_id' => $department->id,
            'name' => 'Computer Science',
            'code' => 'CS',
            'award' => 'BSc',
            'duration_years' => 4,
            'status' => 'active',
        ]);

        $this->post('/register', [
            'name' => 'Student Registrant',
            'email' => 'student@example.com',
            'role' => 'student',
            'university_id' => $universityA->id,
            'program_id' => $program->id,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertSessionHasErrors('program_id');

        $this->assertDatabaseMissing('users', ['email' => 'student@example.com']);
    }

    public function test_supervisors_and_university_admins_cannot_self_register(): void
    {
        $university = University::create([
            'name' => 'Test University',
            'code' => 'TEST-UNI',
            'status' => 'active',
        ]);

        foreach (['supervisor', 'university_supervisor', 'uni_admin', 'system_admin'] as $role) {
            $email = "{$role}@example.com";

            $this->post('/register', [
                'name' => ucfirst($role) . ' Registrant',
                'email' => $email,
                'role' => $role,
                'university_id' => $university->id,
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
            ])->assertSessionHasErrors('role');

            $this->assertDatabaseMissing('users', ['email' => $email]);
        }
    }
}
