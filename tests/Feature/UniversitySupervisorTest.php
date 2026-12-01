<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Logbook;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Program;
use App\Models\Role;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UniversitySupervisorTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_university_supervisor_account_is_linked_to_its_university_and_role(): void
    {
        $university = $this->createUniversity('One');
        $admin = User::factory()->create(['university_id' => $university->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        $this->actingAs($admin)->post('/supervisors', [
            'type' => 'university',
            'university_id' => $university->id,
            'name' => 'Academic Supervisor',
            'email' => 'academic@example.test',
            'job_title' => 'Faculty Supervisor',
            'department' => 'School of Computing',
        ])->assertRedirect();

        $supervisor = Supervisor::with('user.roles')->where('type', 'university')->firstOrFail();
        $this->assertSame($university->id, $supervisor->university_id);
        $this->assertNull($supervisor->organization_id);
        $this->assertSame('School of Computing', $supervisor->department);
        $this->assertSame($university->id, $supervisor->user->university_id);
        $this->assertTrue($supervisor->user->roles->contains('slug', 'university_supervisor'));

        $universityRolePermissions = Role::where('slug', 'university_supervisor')
            ->firstOrFail()
            ->permissions()
            ->pluck('slug')
            ->all();
        $this->assertEqualsCanonicalizing([
            'logs:approve',
            'attendance:audit',
            'milestones:track',
            'milestones:certify',
            'assessments:grade',
        ], $universityRolePermissions);
    }

    public function test_missing_supervisor_department_is_not_filled_with_a_default(): void
    {
        $university = $this->createUniversity('UnspecifiedDepartment');
        $admin = User::factory()->create(['university_id' => $university->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        $this->actingAs($admin)->post('/supervisors', [
            'type' => 'university',
            'university_id' => $university->id,
            'name' => 'Academic Supervisor',
            'email' => 'academic-unspecified@example.test',
            'job_title' => 'Faculty Supervisor',
        ])->assertRedirect();

        $this->assertDatabaseHas('supervisors', [
            'type' => 'university',
            'university_id' => $university->id,
            'department' => null,
        ]);
    }

    public function test_university_supervisor_can_only_be_assigned_to_a_student_from_their_university(): void
    {
        $universityOne = $this->createUniversity('One');
        $universityTwo = $this->createUniversity('Two');
        $studentOne = $this->createStudent($universityOne, 'ONE');
        $studentTwo = $this->createStudent($universityTwo, 'TWO');
        $organization = Organization::create(['name' => 'Host Org']);
        $placementOne = $this->createPlacement($studentOne, $organization);
        $placementTwo = $this->createPlacement($studentTwo, $organization);

        $admin = User::factory()->create(['university_id' => $universityOne->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        $universitySupervisorUser = User::factory()->create([
            'university_id' => $universityOne->id,
        ]);
        $universitySupervisorUser->roles()->attach(
            Role::where('slug', 'university_supervisor')->value('id')
        );
        $supervisor = Supervisor::create([
            'user_id' => $universitySupervisorUser->id,
            'type' => 'university',
            'university_id' => $universityOne->id,
            'job_title' => 'Academic Supervisor',
        ]);

        $this->actingAs($admin)
            ->putJson("/assignments/{$placementOne->id}", [
                'university_supervisor_id' => $supervisor->id,
            ])
            ->assertOk();

        $this->assertDatabaseHas('placements', [
            'id' => $placementOne->id,
            'university_supervisor_id' => $supervisor->id,
        ]);

        $this->putJson("/assignments/{$placementTwo->id}", [
            'university_supervisor_id' => $supervisor->id,
        ])->assertNotFound();
    }

    public function test_university_supervisor_review_queue_is_limited_to_assigned_placements(): void
    {
        $universityOne = $this->createUniversity('One');
        $universityTwo = $this->createUniversity('Two');
        $studentOne = $this->createStudent($universityOne, 'ONE');
        $studentTwo = $this->createStudent($universityTwo, 'TWO');
        $organization = Organization::create(['name' => 'Host Org']);
        $placementOne = $this->createPlacement($studentOne, $organization);
        $placementTwo = $this->createPlacement($studentTwo, $organization);

        $user = User::factory()->create(['university_id' => $universityOne->id]);
        $user->roles()->attach(Role::where('slug', 'university_supervisor')->value('id'));
        $supervisor = Supervisor::create([
            'user_id' => $user->id,
            'type' => 'university',
            'university_id' => $universityOne->id,
            'job_title' => 'Academic Supervisor',
        ]);
        $placementOne->update(['university_supervisor_id' => $supervisor->id]);

        foreach ([$placementOne, $placementTwo] as $placement) {
            Logbook::create([
                'placement_id' => $placement->id,
                'log_date' => '2026-11-30',
                'activities' => 'Completed assigned work.',
                'status' => 'submitted',
            ]);
        }

        $this->actingAs($user)
            ->get('/review')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('review')
                ->has('logbooks', 1)
                ->where('logbooks.0.student_id', (string) $studentOne->id)
                ->has('students', 1)
                ->where('students.0.student_number', $studentOne->student_number)
            );
    }

    public function test_university_and_system_admins_cannot_access_the_milestones_page(): void
    {
        foreach (['uni_admin', 'system_admin'] as $roleSlug) {
            $user = User::factory()->create();
            $user->roles()->attach(Role::where('slug', $roleSlug)->value('id'));

            $this->actingAs($user)
                ->get('/milestones')
                ->assertForbidden();
        }
    }

    public function test_assigned_student_page_uses_students_from_the_supervisors_placements(): void
    {
        $university = $this->createUniversity('One');
        $student = $this->createStudent($university, 'ONE');
        $organization = Organization::create(['name' => 'Host Org']);
        $placement = $this->createPlacement($student, $organization);

        $user = User::factory()->create();
        $user->roles()->attach(Role::where('slug', 'supervisor')->value('id'));
        $supervisor = Supervisor::create([
            'user_id' => $user->id,
            'type' => 'organization',
            'organization_id' => $organization->id,
            'job_title' => 'Field Supervisor',
        ]);
        $placement->update(['supervisor_id' => $supervisor->id]);
        Logbook::create([
            'placement_id' => $placement->id,
            'log_date' => '2026-11-30',
            'activities' => 'Completed assigned work.',
            'status' => 'submitted',
        ]);

        $this->actingAs($user)
            ->get('/students')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/students')
                ->has('students', 1)
                ->where('students.0.id', $student->id)
                ->where('supervisor.organization.name', 'Host Org')
            );
    }

    public function test_student_dashboard_includes_the_assigned_university_supervisor(): void
    {
        $university = $this->createUniversity('One');
        $student = $this->createStudent($university, 'ONE');
        $organization = Organization::create(['name' => 'Host Org']);
        $placement = $this->createPlacement($student, $organization);

        $supervisorUser = User::factory()->create(['university_id' => $university->id]);
        $supervisor = Supervisor::create([
            'user_id' => $supervisorUser->id,
            'type' => 'university',
            'university_id' => $university->id,
            'job_title' => 'Academic Supervisor',
        ]);
        $placement->update(['university_supervisor_id' => $supervisor->id]);

        $student->user->roles()->attach(Role::where('slug', 'student')->value('id'));

        $this->actingAs($student->user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where(
                    'dashboardData.activePlacement.university_supervisor.user.name',
                    $supervisorUser->name
                )
            );
    }

    private function createUniversity(string $suffix): University
    {
        return University::create([
            'name' => "University {$suffix}",
            'code' => strtoupper($suffix),
        ]);
    }

    private function createStudent(University $university, string $suffix): Student
    {
        $department = Department::create([
            'university_id' => $university->id,
            'name' => "Department {$suffix}",
            'code' => $suffix,
        ]);
        $program = Program::create([
            'department_id' => $department->id,
            'name' => "Program {$suffix}",
            'code' => $suffix,
            'award' => 'BSc',
            'duration_years' => 4,
        ]);
        $user = User::factory()->create();

        return Student::create([
            'user_id' => $user->id,
            'program_id' => $program->id,
            'student_number' => "STU-{$suffix}",
            'year_of_study' => 3,
        ]);
    }

    private function createPlacement(Student $student, Organization $organization): Placement
    {
        return Placement::create([
            'student_id' => $student->id,
            'organization_id' => $organization->id,
            'start_date' => '2026-11-01',
            'end_date' => '2027-01-31',
            'status' => 'active',
        ]);
    }
}
