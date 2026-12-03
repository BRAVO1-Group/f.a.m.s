<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Department;
use App\Models\Logbook;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\Placement;
use App\Models\Program;
use App\Models\Role;
use App\Models\Student;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UniversityWorkspaceIsolationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_system_admin_creates_an_isolated_workspace_and_initial_admin(): void
    {
        $systemAdmin = $this->createUserWithRole('system_admin');

        $this->actingAs($systemAdmin)
            ->post('/universities', [
                'name' => 'North University',
                'code' => 'north-uni',
                'country' => 'Uganda',
                'email' => 'contact@north.example.test',
                'admin_name' => 'North Workspace Admin',
                'admin_email' => 'admin@north.example.test',
                'admin_password' => 'SafeWorkspacePass!26',
                'admin_password_confirmation' => 'SafeWorkspacePass!26',
            ])
            ->assertRedirect();

        $university = University::where('code', 'NORTH-UNI')->firstOrFail();
        $admin = User::where('email', 'admin@north.example.test')->firstOrFail();

        $this->assertSame($university->id, $admin->university_id);
        $this->assertTrue(Hash::check('SafeWorkspacePass!26', $admin->password));
        $this->assertTrue($admin->roles()->where('slug', 'uni_admin')->exists());
        $this->assertFalse($admin->roles()->where('slug', 'system_admin')->exists());

        $this->actingAs($systemAdmin)
            ->get('/universities')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/universities')
                ->has('universities', 1)
                ->where('universities.0.name', 'North University')
                ->where('universities.0.admins_count', 1)
            );
    }

    public function test_university_admin_cannot_create_or_view_other_workspaces(): void
    {
        $university = $this->createUniversity('NORTH');
        $this->createUniversity('SOUTH');
        $admin = User::factory()->create(['university_id' => $university->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));
        $uniAdminRole = Role::where('slug', 'uni_admin')->firstOrFail();
        $this->assertFalse($uniAdminRole->permissions()->where('slug', 'rbac:manage')->exists());
        $uniAdminRole->permissions()->syncWithoutDetaching([
            Permission::where('slug', 'rbac:manage')->value('id'),
        ]);

        $this->actingAs($admin)
            ->get('/universities')
            ->assertForbidden();
        $this->get('/rbac')->assertForbidden();

        $this->post('/universities', [
            'name' => 'Unauthorized Workspace',
            'code' => 'OTHER',
            'country' => 'Uganda',
            'admin_name' => 'Other Admin',
            'admin_email' => 'other-admin@example.test',
            'admin_password' => 'SafeWorkspacePass!26',
            'admin_password_confirmation' => 'SafeWorkspacePass!26',
        ])->assertForbidden();

        $this->put("/universities/{$university->id}", [
            'name' => 'Unauthorized Edit',
            'code' => 'NORTH',
            'country' => 'Uganda',
        ])->assertForbidden();

        $this->patch("/universities/{$university->id}/status", [
            'status' => 'suspended',
        ])->assertForbidden();

        $this->assertDatabaseMissing('universities', ['code' => 'OTHER']);
        $this->assertDatabaseHas('universities', [
            'id' => $university->id,
            'name' => $university->name,
            'status' => 'active',
        ]);
    }

    public function test_system_admin_can_edit_suspend_and_reactivate_workspaces(): void
    {
        $university = $this->createUniversity('NORTH');
        $systemAdmin = $this->createUserWithRole('system_admin');

        $this->actingAs($systemAdmin)
            ->put("/universities/{$university->id}", [
                'name' => 'Northern University',
                'code' => 'north',
                'country' => 'Uganda',
                'email' => 'contact@north.example.test',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('universities', [
            'id' => $university->id,
            'name' => 'Northern University',
            'code' => 'NORTH',
            'email' => 'contact@north.example.test',
        ]);

        $this->actingAs($systemAdmin)
            ->patch("/universities/{$university->id}/status", [
                'status' => 'suspended',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('universities', [
            'id' => $university->id,
            'status' => 'suspended',
        ]);

        $this->actingAs($systemAdmin)
            ->patch("/universities/{$university->id}/status", [
                'status' => 'active',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('universities', [
            'id' => $university->id,
            'status' => 'active',
        ]);
    }

    public function test_system_admin_without_workspace_permission_cannot_manage_workspaces(): void
    {
        $university = $this->createUniversity('NORTH');
        $systemAdmin = $this->createUserWithRole('system_admin');
        $systemAdminRole = Role::where('slug', 'system_admin')->firstOrFail();
        $permissionId = Permission::where('slug', 'universities:manage')->value('id');
        $systemAdminRole->permissions()->detach($permissionId);

        $this->actingAs($systemAdmin)
            ->get('/universities')
            ->assertForbidden();

        $this->actingAs($systemAdmin)
            ->patch("/universities/{$university->id}/status", [
                'status' => 'suspended',
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('universities', [
            'id' => $university->id,
            'status' => 'active',
        ]);
    }

    public function test_suspended_workspace_users_are_blocked_until_reactivated(): void
    {
        $university = $this->createUniversity('SUSPENDED');
        $universityAdmin = User::factory()->create(['university_id' => $university->id]);
        $universityAdmin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));
        $systemAdmin = $this->createUserWithRole('system_admin');

        $university->update(['status' => 'suspended']);

        $this->actingAs($universityAdmin)
            ->get('/dashboard')
            ->assertForbidden();

        $this->actingAs($systemAdmin)
            ->patch("/universities/{$university->id}/status", [
                'status' => 'active',
            ])
            ->assertRedirect();

        $this->actingAs($universityAdmin)
            ->get('/dashboard')
            ->assertOk();
    }

    public function test_university_admin_lists_and_creates_only_students_in_its_tenant(): void
    {
        $universityA = $this->createUniversity('A');
        $universityB = $this->createUniversity('B');
        [$studentA, $programA] = $this->createStudent($universityA, 'A');
        [$studentB, $programB] = $this->createStudent($universityB, 'B');
        $admin = User::factory()->create(['university_id' => $universityA->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        $this->actingAs($admin)
            ->get('/students')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/students')
                ->has('students', 1)
                ->where('students.0.id', $studentA->id)
                ->has('programs', 1)
                ->where('programs.0.id', $programA->id)
            );

        $this->get("/students/{$studentB->id}")->assertNotFound();

        $this->postJson('/students', [
            'name' => 'New Tenant Student',
            'email' => 'new-student@example.test',
            'student_number' => 'NEW-A-001',
            'program_id' => $programB->id,
        ])->assertUnprocessable();

        $this->postJson('/students', [
            'name' => 'New Tenant Student',
            'email' => 'new-student@example.test',
            'student_number' => 'NEW-A-001',
            'program_id' => $programA->id,
        ])->assertCreated();

        $createdStudent = Student::where('student_number', 'NEW-A-001')->firstOrFail();
        $this->assertSame($universityA->id, $createdStudent->user->university_id);
        $this->assertSame($programA->id, $createdStudent->program_id);
    }

    public function test_university_admin_cannot_view_or_modify_other_tenant_placements(): void
    {
        $universityA = $this->createUniversity('PLACEMENT-A');
        $universityB = $this->createUniversity('PLACEMENT-B');
        [$studentA] = $this->createStudent($universityA, 'PLACEMENT-A');
        [$studentB] = $this->createStudent($universityB, 'PLACEMENT-B');
        $organization = Organization::create(['name' => 'Shared Host Organization']);
        $placementA = $this->createPlacement($studentA, $organization);
        $placementB = $this->createPlacement($studentB, $organization);
        foreach ([$placementA, $placementB] as $placement) {
            Logbook::create([
                'placement_id' => $placement->id,
                'log_date' => '2026-11-30',
                'activities' => 'Tenant-private logbook entry.',
                'status' => 'submitted',
            ]);
            Attendance::create([
                'placement_id' => $placement->id,
                'attendance_date' => '2026-11-30',
                'check_in' => '2026-11-30 08:00:00',
                'check_out' => '2026-11-30 17:00:00',
            ]);
        }
        $admin = User::factory()->create(['university_id' => $universityA->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        $this->actingAs($admin)
            ->get('/placements')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/placements')
                ->has('placements', 1)
                ->where('placements.0.id', $placementA->id)
            );

        $this->get('/attendance')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('attendance', 1));

        $this->get('/review')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('review')
                ->has('logbooks', 1)
                ->where('logbooks.0.student_id', (string) $studentA->id)
            );

        $this->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.totalStudents', 1)
                ->where('stats.totalPlacements', 1)
                ->where('stats.totalLogbooks', 1)
            );

        $this->putJson("/placements/{$placementB->id}", ['status' => 'completed'])
            ->assertNotFound();

        $this->assertDatabaseHas('placements', [
            'id' => $placementB->id,
            'status' => 'active',
        ]);
    }

    public function test_system_admin_routes_and_dashboard_do_not_expose_tenant_records(): void
    {
        $university = $this->createUniversity('PLATFORM');
        [$student] = $this->createStudent($university, 'PLATFORM');
        $organization = Organization::create(['name' => 'Platform Host']);
        $placement = $this->createPlacement($student, $organization);
        Logbook::create([
            'placement_id' => $placement->id,
            'log_date' => '2026-11-30',
            'activities' => 'Private student activity',
            'status' => 'submitted',
        ]);
        $systemAdmin = $this->createUserWithRole('system_admin');

        foreach ([
            '/students',
            '/placements',
            '/assignments',
            '/supervisors',
            '/attendance',
            '/review',
            '/evaluations',
            '/reports',
        ] as $path) {
            $this->actingAs($systemAdmin)->get($path)->assertForbidden();
        }

        $this->actingAs($systemAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->has('dashboardData.statistics.totalUniversities')
                ->has('dashboardData.recentUniversities', 1)
                ->missing('dashboardData.recentUsers')
                ->missing('dashboardData.recentPlacements')
                ->missing('dashboardData.recentLogbooks')
            );

        $this->actingAs($systemAdmin)
            ->get('/rbac')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('admin/rbac'));
    }

    public function test_student_can_view_reports_scoped_to_their_own_placement(): void
    {
        $universityA = $this->createUniversity('REPORT-A');
        [$studentA] = $this->createStudent($universityA, 'REPORT-A');
        $studentUser = User::findOrFail($studentA->user_id);
        $studentUser->roles()->attach(Role::where('slug', 'student')->value('id'));

        $universityB = $this->createUniversity('REPORT-B');
        [$studentB] = $this->createStudent($universityB, 'REPORT-B');
        $organization = Organization::create(['name' => 'Reports Host']);
        $placementA = $this->createPlacement($studentA, $organization);
        $placementB = $this->createPlacement($studentB, $organization);

        Logbook::create([
            'placement_id' => $placementA->id,
            'log_date' => '2026-11-29',
            'activities' => 'Student report activity',
            'status' => 'approved',
        ]);
        Logbook::create([
            'placement_id' => $placementB->id,
            'log_date' => '2026-11-30',
            'activities' => 'Other student activity',
            'status' => 'submitted',
        ]);

        $this->actingAs($studentUser)
            ->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.totalStudents', 1)
                ->where('stats.totalPlacements', 1)
                ->where('stats.totalLogbooks', 1)
                ->where('stats.approvedLogbooks', 1)
                ->where('stats.submittedLogbooks', 0)
            );
    }

    private function createUserWithRole(string $slug): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::where('slug', $slug)->value('id'));

        return $user;
    }

    private function createUniversity(string $code): University
    {
        return University::create([
            'name' => "University {$code}",
            'code' => $code,
        ]);
    }

    private function createStudent(University $university, string $suffix): array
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
        $user = User::factory()->create(['university_id' => $university->id]);
        $student = Student::create([
            'user_id' => $user->id,
            'program_id' => $program->id,
            'student_number' => "STU-{$suffix}",
            'year_of_study' => 3,
        ]);

        return [$student, $program];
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
