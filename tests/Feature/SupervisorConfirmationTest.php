<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Department;
use App\Models\Milestone;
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
use Tests\TestCase;

class SupervisorConfirmationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_host_supervisor_can_approve_and_reject_checked_out_attendance(): void
    {
        [$student, $hostUser, $placement] = $this->placementSetup();
        $approved = $this->createAttendance($placement, '2026-11-29');
        $rejected = $this->createAttendance($placement, '2026-11-30');

        $this->actingAs($hostUser)
            ->patch("/attendance/{$approved->id}/verification", ['decision' => 'approved'])
            ->assertRedirect();
        $this->patch("/attendance/{$rejected->id}/verification", ['decision' => 'rejected'])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'id' => $approved->id,
            'verification_status' => 'approved',
            'reviewed_by' => $hostUser->id,
        ]);
        $this->assertDatabaseHas('attendances', [
            'id' => $rejected->id,
            'verification_status' => 'rejected',
            'reviewed_by' => $hostUser->id,
        ]);

        $this->actingAs($student->user)
            ->get('/attendance')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('canVerifyAttendance', false)
                ->where('attendance.0.verification_status', 'rejected')
                ->where('attendance.1.verification_status', 'approved')
            );
    }

    public function test_only_assigned_host_supervisor_can_review_attendance(): void
    {
        [, , $placement] = $this->placementSetup();
        $attendance = $this->createAttendance($placement, '2026-11-30');

        $otherHost = User::factory()->create();
        $otherHost->roles()->attach(Role::where('slug', 'supervisor')->value('id'));
        Supervisor::create([
            'user_id' => $otherHost->id,
            'type' => 'organization',
            'organization_id' => $placement->organization_id,
            'job_title' => 'Field Supervisor',
        ]);

        $this->actingAs($otherHost)
            ->patch("/attendance/{$attendance->id}/verification", ['decision' => 'approved'])
            ->assertNotFound();

        $universitySupervisor = User::factory()->create([
            'university_id' => $placement->student->program->department->university_id,
        ]);
        $universitySupervisor->roles()->attach(
            Role::where('slug', 'university_supervisor')->value('id')
        );
        $universitySupervisorProfile = Supervisor::create([
            'user_id' => $universitySupervisor->id,
            'type' => 'university',
            'university_id' => $placement->student->program->department->university_id,
            'job_title' => 'University Supervisor',
        ]);
        $placement->update(['university_supervisor_id' => $universitySupervisorProfile->id]);

        $this->actingAs($universitySupervisor)
            ->patch("/attendance/{$attendance->id}/verification", ['decision' => 'approved'])
            ->assertForbidden();
    }

    public function test_completed_student_tasks_wait_for_host_confirmation(): void
    {
        [$student, $hostUser, $placement] = $this->placementSetup();
        $milestone = $this->createMilestone($student, $placement);

        $this->actingAs($student->user)
            ->patchJson("/milestones/{$milestone->id}/tasks", [
                'task_id' => 'task-1',
                'completed' => true,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('milestones', [
            'id' => $milestone->id,
            'status' => 'under_review',
            'completed_at' => null,
            'completed_by' => null,
        ]);

        $this->patchJson("/milestones/{$milestone->id}/tasks", [
            'task_id' => 'task-1',
            'completed' => false,
        ])->assertUnprocessable();

        $this->actingAs($hostUser)
            ->patch("/milestones/{$milestone->id}/feedback", [
                'feedback' => 'Work confirmed.',
                'complete' => true,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('milestones', [
            'id' => $milestone->id,
            'status' => 'completed',
            'completed_by' => $hostUser->id,
        ]);
    }

    public function test_university_supervisor_cannot_confirm_milestone_completion(): void
    {
        [$student, , $placement] = $this->placementSetup();
        $universitySupervisor = User::factory()->create([
            'university_id' => $placement->student->program->department->university_id,
        ]);
        $universitySupervisor->roles()->attach(
            Role::where('slug', 'university_supervisor')->value('id')
        );
        $profile = Supervisor::create([
            'user_id' => $universitySupervisor->id,
            'type' => 'university',
            'university_id' => $placement->student->program->department->university_id,
            'job_title' => 'University Supervisor',
        ]);
        $placement->update(['university_supervisor_id' => $profile->id]);
        $milestone = $this->createMilestone($student, $placement, 'under_review');

        $this->actingAs($universitySupervisor)
            ->patch("/milestones/{$milestone->id}/feedback", [
                'feedback' => 'Academic feedback.',
                'complete' => true,
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('milestones', [
            'id' => $milestone->id,
            'status' => 'under_review',
            'completed_by' => null,
        ]);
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
        $studentUser->roles()->attach(Role::where('slug', 'student')->value('id'));
        $student = Student::create([
            'user_id' => $studentUser->id,
            'program_id' => $program->id,
            'student_number' => 'TEST-001',
            'year_of_study' => 3,
        ]);
        $organization = Organization::create(['name' => 'Test Organization']);
        $hostUser = User::factory()->create();
        $hostUser->roles()->attach(Role::where('slug', 'supervisor')->value('id'));
        $host = Supervisor::create([
            'user_id' => $hostUser->id,
            'type' => 'organization',
            'organization_id' => $organization->id,
            'job_title' => 'Field Supervisor',
        ]);
        $placement = Placement::create([
            'student_id' => $student->id,
            'organization_id' => $organization->id,
            'supervisor_id' => $host->id,
            'start_date' => '2026-11-01',
            'end_date' => '2027-02-01',
            'status' => 'active',
        ]);

        return [$student, $hostUser, $placement];
    }

    private function createAttendance(Placement $placement, string $date): Attendance
    {
        return Attendance::create([
            'placement_id' => $placement->id,
            'attendance_date' => $date,
            'check_in' => "{$date} 08:00:00",
            'check_out' => "{$date} 17:00:00",
        ]);
    }

    private function createMilestone(
        Student $student,
        Placement $placement,
        string $status = 'in_progress'
    ): Milestone {
        return Milestone::create([
            'placement_id' => $placement->id,
            'student_id' => $student->id,
            'phase' => 'Phase 1',
            'title' => 'Test Milestone',
            'target_week' => 'Week 1',
            'status' => $status,
            'tasks' => [['id' => 'task-1', 'title' => 'Complete work', 'completed' => false]],
        ]);
    }
}
