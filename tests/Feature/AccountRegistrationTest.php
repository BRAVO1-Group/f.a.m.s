<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    public function test_users_can_register_with_each_supported_role(): void
    {
        $university = University::create([
            'name' => 'Test University',
            'code' => 'TEST-UNI',
            'status' => 'active',
        ]);

        foreach (['student', 'supervisor', 'uni_admin'] as $roleSlug) {
            $response = $this->post('/register', [
                'name' => ucfirst($roleSlug) . ' Registrant',
                'email' => $roleSlug . '@example.com',
                'role' => $roleSlug,
                'university_id' => $university->id,
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
            ]);

            $user = User::where('email', $roleSlug . '@example.com')->firstOrFail();

            $response->assertRedirect('/dashboard');
            $this->assertAuthenticatedAs($user);
            $this->assertSame($university->id, $user->university_id);
            $this->assertDatabaseHas('role_user', [
                'user_id' => $user->id,
                'role_id' => Role::where('slug', $roleSlug)->value('id'),
            ]);

            auth()->logout();
        }
    }
}
