<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Program;
use App\Models\Role;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AcademicStructureManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_university_admin_can_create_update_and_deactivate_own_departments_and_programs(): void
    {
        $university = $this->createUniversity('NORTH');
        $admin = $this->createUniversityAdmin($university);

        $this->actingAs($admin)
            ->post('/departments', [
                'name' => 'School of Computing',
                'code' => 'cs',
                'description' => 'Computing and information technology.',
            ])
            ->assertRedirect();

        $department = Department::where('university_id', $university->id)
            ->where('code', 'CS')
            ->firstOrFail();

        $this->actingAs($admin)
            ->post('/programs', [
                'department_id' => $department->id,
                'name' => 'Computer Science',
                'code' => 'bsc-cs',
                'award' => 'Bachelor of Science',
                'duration_years' => 4,
                'description' => 'Undergraduate computing program.',
            ])
            ->assertRedirect();

        $program = Program::where('department_id', $department->id)
            ->where('code', 'BSC-CS')
            ->firstOrFail();

        $this->actingAs($admin)
            ->get('/departments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/academic-structure')
                ->has('departments', 1)
                ->where('departments.0.programs.0.id', $program->id)
            );

        $this->actingAs($admin)
            ->put("/departments/{$department->id}", [
                'name' => 'School of Computing & Informatics',
                'code' => 'SCI',
                'description' => 'Updated description.',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->put("/programs/{$program->id}", [
                'name' => 'BSc Computer Science',
                'code' => 'BSC-CS',
                'award' => 'Bachelor of Science',
                'duration_years' => 4,
                'description' => 'Updated program description.',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch("/departments/{$department->id}/status", ['status' => 'inactive'])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch("/programs/{$program->id}/status", ['status' => 'inactive'])
            ->assertRedirect();

        $this->assertDatabaseHas('departments', [
            'id' => $department->id,
            'name' => 'School of Computing & Informatics',
            'status' => 'inactive',
        ]);
        $this->assertDatabaseHas('programs', [
            'id' => $program->id,
            'name' => 'BSc Computer Science',
            'status' => 'inactive',
        ]);
    }

    public function test_university_admin_academic_structure_is_scoped_to_its_university(): void
    {
        $universityA = $this->createUniversity('NORTH');
        $universityB = $this->createUniversity('SOUTH');
        $departmentA = $this->createDepartment($universityA, 'A');
        $departmentB = $this->createDepartment($universityB, 'B');
        $programB = $this->createProgram($departmentB, 'B');
        $admin = $this->createUniversityAdmin($universityA);

        $this->actingAs($admin)
            ->get('/departments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('departments', 1)
                ->where('departments.0.id', $departmentA->id)
            );

        $this->actingAs($admin)
            ->postJson('/programs', [
                'department_id' => $departmentB->id,
                'name' => 'Unauthorized Program',
                'code' => 'NOPE',
                'award' => 'Bachelor of Science',
                'duration_years' => 4,
            ])
            ->assertUnprocessable();

        $this->actingAs($admin)
            ->putJson("/programs/{$programB->id}", [
                'name' => 'Unauthorized Edit',
                'code' => 'NOPE',
                'award' => 'Bachelor of Science',
                'duration_years' => 4,
            ])
            ->assertNotFound();

        $this->actingAs($admin)
            ->patchJson("/departments/{$departmentB->id}/status", ['status' => 'inactive'])
            ->assertNotFound();

        $this->assertDatabaseMissing('programs', ['code' => 'NOPE']);
        $this->assertDatabaseHas('programs', [
            'id' => $programB->id,
            'status' => 'active',
        ]);
    }

    public function test_only_university_admins_can_manage_academic_structure(): void
    {
        $university = $this->createUniversity('NORTH');
        $department = $this->createDepartment($university, 'CS');
        $systemAdmin = User::factory()->create();
        $systemAdmin->roles()->attach(Role::where('slug', 'system_admin')->value('id'));

        $this->actingAs($systemAdmin)->get('/departments')->assertForbidden();
        $this->post('/departments', [
            'name' => 'Unauthorized Department',
            'code' => 'NOPE',
        ])->assertForbidden();
        $this->patch("/departments/{$department->id}/status", [
            'status' => 'inactive',
        ])->assertForbidden();

        $this->assertDatabaseHas('departments', [
            'id' => $department->id,
            'status' => 'active',
        ]);
    }

    public function test_inactive_departments_and_programs_cannot_be_used_for_new_student_enrollment(): void
    {
        $university = $this->createUniversity('NORTH');
        $activeDepartment = $this->createDepartment($university, 'ACTIVE');
        $inactiveDepartment = $this->createDepartment($university, 'INACTIVE', 'inactive');
        $activeProgram = $this->createProgram($activeDepartment, 'ACTIVE');
        $inactiveProgram = $this->createProgram($activeDepartment, 'INACTIVE', 'inactive');
        $programInInactiveDepartment = $this->createProgram($inactiveDepartment, 'INACTIVE-DEPT');
        $admin = $this->createUniversityAdmin($university);

        $this->actingAs($admin)
            ->get('/students')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('programs', 1)
                ->where('programs.0.id', $activeProgram->id)
            );

        foreach ([$inactiveProgram, $programInInactiveDepartment] as $program) {
            $this->actingAs($admin)
                ->postJson('/students', [
                    'name' => 'New Student',
                    'email' => "student-{$program->id}@example.test",
                    'student_number' => "STU-{$program->id}",
                    'program_id' => $program->id,
                ])
                ->assertUnprocessable();
        }
    }

    private function createUniversity(string $code): University
    {
        return University::create([
            'name' => "University {$code}",
            'code' => $code,
        ]);
    }

    private function createUniversityAdmin(University $university): User
    {
        $admin = User::factory()->create(['university_id' => $university->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        return $admin;
    }

    private function createDepartment(
        University $university,
        string $code,
        string $status = 'active',
    ): Department {
        return Department::create([
            'university_id' => $university->id,
            'name' => "Department {$code}",
            'code' => $code,
            'status' => $status,
        ]);
    }

    private function createProgram(
        Department $department,
        string $code,
        string $status = 'active',
    ): Program {
        return Program::create([
            'department_id' => $department->id,
            'name' => "Program {$code}",
            'code' => $code,
            'award' => 'Bachelor of Science',
            'duration_years' => 4,
            'status' => $status,
        ]);
    }
}
