<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\Program;
use App\Models\Role;
use App\Models\Student;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlacementWorkdayCalculationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_placement_calculates_end_date_and_total_workdays(): void
    {
        [$admin, $student, $organization] = $this->placementSetup();

        $response = $this->actingAs($admin)->postJson('/placements', [
            'student_id' => $student->id,
            'organization_id' => $organization->id,
            'start_date' => '2026-06-01',
            'days_per_week' => 5,
            'duration_months' => 3,
        ])->assertCreated()
            ->assertJsonPath('placement.required_days', 66);

        $this->assertStringStartsWith('2026-09-01', $response->json('placement.end_date'));
        $placementId = $response->json('placement.id');

        $this->assertDatabaseHas('placements', [
            'id' => $placementId,
            'days_per_week' => 5,
            'duration_months' => 3,
            'required_days' => 66,
        ]);
        $this->assertSame(
            '2026-09-01',
            Placement::findOrFail($placementId)->end_date->toDateString()
        );
    }

    public function test_updating_days_per_week_recalculates_required_workdays(): void
    {
        [$admin, $student, $organization] = $this->placementSetup();

        $placementId = $this->actingAs($admin)->postJson('/placements', [
            'student_id' => $student->id,
            'organization_id' => $organization->id,
            'start_date' => '2026-06-01',
            'days_per_week' => 5,
            'duration_months' => 3,
        ])->assertCreated()->json('placement.id');

        $response = $this->putJson("/placements/{$placementId}", [
            'days_per_week' => 3,
            'duration_months' => 2,
        ])->assertOk()
            ->assertJsonPath('placement.required_days', 26);

        $this->assertStringStartsWith('2026-08-01', $response->json('placement.end_date'));
    }

    private function placementSetup(): array
    {
        $university = University::create([
            'name' => 'Test University',
            'code' => 'TEST',
        ]);
        $department = Department::create([
            'university_id' => $university->id,
            'name' => 'Test Department',
            'code' => 'TEST',
        ]);
        $program = Program::create([
            'department_id' => $department->id,
            'name' => 'Test Program',
            'code' => 'TEST',
            'award' => 'BSc',
            'duration_years' => 4,
        ]);
        $studentUser = User::factory()->create();
        $student = Student::create([
            'user_id' => $studentUser->id,
            'program_id' => $program->id,
            'student_number' => 'TEST-001',
            'year_of_study' => 3,
        ]);
        $organization = Organization::create(['name' => 'Test Organization']);
        $admin = User::factory()->create(['university_id' => $university->id]);
        $admin->roles()->attach(Role::where('slug', 'uni_admin')->value('id'));

        return [$admin, $student, $organization];
    }
}
