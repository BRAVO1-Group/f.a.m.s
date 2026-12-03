<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Department;
use App\Models\HostSupervisorVerificationRequest;
use App\Models\Organization;
use App\Models\Placement;
use App\Models\ProspectiveCompany;
use App\Models\Program;
use App\Models\Role;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\University;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StudentPlacementJourneyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_registered_student_accounts_are_available_to_their_university_admin(): void
    {
        $university = $this->createUniversity('REGISTRATION');
        $program = $this->createProgram($university);

        $this->post('/register', [
            'name' => 'New Student',
            'email' => 'new-student@example.test',
            'role' => 'student',
            'university_id' => $university->id,
            'program_id' => $program->id,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertRedirect('/dashboard');
        $studentAccount = User::where('email', 'new-student@example.test')->firstOrFail();
        $admin = $this->createUserWithRole('uni_admin', $university);

        $this->actingAs($admin)
            ->get('/students')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('students', 0)
                ->has('registeredStudentAccounts', 1)
                ->where('registeredStudentAccounts.0.id', $studentAccount->id)
                ->where('registeredStudentAccounts.0.email', $studentAccount->email)
                ->where('registeredStudentAccounts.0.registration_program.name', $program->name)
            );

        $otherUniversity = $this->createUniversity('OTHER-REGISTRATION');
        $otherAdmin = $this->createUserWithRole('uni_admin', $otherUniversity);
        $this->actingAs($otherAdmin)
            ->get('/students')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('registeredStudentAccounts', 0)
            );
        $this->actingAs($otherAdmin)
            ->post('/students/complete-registration', [
                'user_id' => $studentAccount->id,
                'student_number' => 'REG-FOREIGN',
            ])
            ->assertNotFound();

        $this->actingAs($admin)
            ->post('/students/complete-registration', [
                'user_id' => $studentAccount->id,
                'student_number' => 'REG-1001',
                'year_of_study' => 2,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('students', [
            'user_id' => $studentAccount->id,
            'program_id' => $program->id,
            'student_number' => 'REG-1001',
        ]);
        $this->actingAs($admin)
            ->get('/students')
            ->assertInertia(fn (Assert $page) => $page
                ->has('students', 1)
                ->has('registeredStudentAccounts', 0)
            );
    }

    public function test_company_choices_are_student_owned_and_duplicate_names_are_rejected(): void
    {
        Storage::fake('local');
        $university = $this->createUniversity('COMPANIES');
        [$studentA, $userA] = $this->createStudent($university, 'COMPANY-A');
        [$studentB, $userB] = $this->createStudent($university, 'COMPANY-B');

        $this->actingAs($userA)
            ->post('/student/prospective-companies', [
                'name' => 'Example Host',
                'industry' => 'Technology',
                'city' => 'Kampala',
            ])
            ->assertRedirect();
        $this->assertDatabaseHas('prospective_companies', [
            'student_id' => $studentA->id,
            'normalized_name' => 'example host',
        ]);

        $company = ProspectiveCompany::where('student_id', $studentA->id)->firstOrFail();

        $this->actingAs($userA)
            ->postJson('/student/prospective-companies', [
                'name' => '  EXAMPLE HOST ',
                'industry' => 'Technology',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->actingAs($userB)
            ->postJson('/student/host-supervisor-verification', [
                'prospective_company_id' => $company->id,
                'name' => 'Host Supervisor',
                'job_title' => 'Team Lead',
                'email' => 'host@example.test',
                'phone' => '+256700000000',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('prospective_company_id');

        $this->actingAs($userB)
            ->postJson('/student/placement-confirmation', [
                'prospective_company_id' => $company->id,
                'position' => 'Intern',
                'start_date' => now()->addWeek()->toDateString(),
                'days_per_week' => 5,
                'duration_months' => 3,
                'acceptance_letter' => UploadedFile::fake()->create('acceptance.pdf', 100),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('prospective_company_id');

        $this->actingAs($userB)
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->has('dashboardData.prospectiveCompanies', 0)
            );
    }

    public function test_supervisor_verification_is_reviewed_only_by_the_student_university(): void
    {
        Notification::fake();
        $universityA = $this->createUniversity('VERIFY-A');
        $universityB = $this->createUniversity('VERIFY-B');
        [$studentA, $userA] = $this->createStudent($universityA, 'VERIFY-STUDENT-A');
        [$studentB, $userB] = $this->createStudent($universityB, 'VERIFY-STUDENT-B');
        $companyA = $studentA->prospectiveCompanies()->create([
            'name' => 'University A Host',
            'normalized_name' => 'university a host',
            'industry' => 'Technology',
            'sort_order' => 1,
        ]);
        $companyB = $studentB->prospectiveCompanies()->create([
            'name' => 'University B Host',
            'normalized_name' => 'university b host',
            'industry' => 'Technology',
            'sort_order' => 1,
        ]);
        $organizationA = Organization::create([
            'name' => $companyA->name,
            'industry' => $companyA->industry,
            'status' => 'active',
        ]);
        $organizationB = Organization::create([
            'name' => $companyB->name,
            'industry' => $companyB->industry,
            'status' => 'active',
        ]);
        $placementA = Placement::create([
            'student_id' => $studentA->id,
            'organization_id' => $organizationA->id,
            'prospective_company_id' => $companyA->id,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addMonths(3)->toDateString(),
            'status' => 'active',
        ]);
        Placement::create([
            'student_id' => $studentB->id,
            'organization_id' => $organizationB->id,
            'prospective_company_id' => $companyB->id,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addMonths(3)->toDateString(),
            'status' => 'active',
        ]);
        $adminA = $this->createUserWithRole('uni_admin', $universityA);
        $adminB = $this->createUserWithRole('uni_admin', $universityB);

        $this->actingAs($userA)
            ->post('/student/host-supervisor-verification', [
                'prospective_company_id' => $companyA->id,
                'name' => 'Supervisor A',
                'job_title' => 'Engineering Lead',
                'email' => 'supervisor-a@example.test',
                'phone' => '+256700000001',
            ])
            ->assertRedirect();
        $requestA = HostSupervisorVerificationRequest::where('student_id', $studentA->id)
            ->firstOrFail();

        $this->actingAs($adminA)
            ->get('/supervisors')
            ->assertInertia(fn (Assert $page) => $page
                ->has('verificationRequests', 1)
                ->where('verificationRequests.0.id', $requestA->id)
                ->where('verificationRequests.0.prospective_company.name', $companyA->name)
            );

        $this->actingAs($adminB)
            ->get('/supervisors')
            ->assertInertia(fn (Assert $page) => $page->has('verificationRequests', 0));
        $this->actingAs($userA)
            ->patch("/host-supervisor-verification-requests/{$requestA->id}", [
                'status' => 'approved',
            ])
            ->assertForbidden();
        $this->actingAs($adminB)
            ->patch("/host-supervisor-verification-requests/{$requestA->id}", [
                'status' => 'approved',
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->patch("/host-supervisor-verification-requests/{$requestA->id}", [
                'status' => 'approved',
            ])
            ->assertRedirect();
        $this->assertDatabaseHas('host_supervisor_verification_requests', [
            'id' => $requestA->id,
            'status' => 'approved',
            'reviewed_by' => $adminA->id,
        ]);
        $supervisorUser = User::where('email', 'supervisor-a@example.test')->firstOrFail();
        $supervisor = Supervisor::where('user_id', $supervisorUser->id)->firstOrFail();
        $this->assertDatabaseHas('host_supervisor_verification_requests', [
            'id' => $requestA->id,
            'verified_supervisor_id' => $supervisor->id,
        ]);
        $this->assertDatabaseHas('role_user', [
            'user_id' => $supervisorUser->id,
            'role_id' => Role::where('slug', 'supervisor')->value('id'),
        ]);
        $this->assertDatabaseHas('placements', [
            'id' => $placementA->id,
            'supervisor_id' => $supervisor->id,
        ]);
        Notification::assertSentTo($supervisorUser, ResetPassword::class);
        $this->actingAs($adminA)
            ->get('/supervisors')
            ->assertInertia(fn (Assert $page) => $page
                ->has('supervisors', 1)
                ->where('supervisors.0.id', $supervisor->id)
                ->where('supervisors.0.user.email', 'supervisor-a@example.test')
                ->has('verificationRequests', 0)
            );
        $this->actingAs($userA)
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->where('dashboardData.supervisorVerificationRequest.status', 'approved')
            );

        $this->actingAs($userB)
            ->post('/student/host-supervisor-verification', [
                'prospective_company_id' => $companyB->id,
                'name' => 'Supervisor B',
                'job_title' => 'Engineering Lead',
                'email' => 'supervisor-b@example.test',
                'phone' => '+256700000002',
            ])
            ->assertRedirect();
        $requestB = HostSupervisorVerificationRequest::where('student_id', $studentB->id)
            ->firstOrFail();
        $this->actingAs($adminB)
            ->patch("/host-supervisor-verification-requests/{$requestB->id}", [
                'status' => 'rejected',
                'review_note' => 'Please provide a company email address.',
            ])
            ->assertRedirect();
        $this->assertDatabaseHas('host_supervisor_verification_requests', [
            'id' => $requestB->id,
            'status' => 'rejected',
            'reviewed_by' => $adminB->id,
            'review_note' => 'Please provide a company email address.',
        ]);
        $this->assertDatabaseMissing('users', ['email' => 'supervisor-b@example.test']);
    }

    public function test_student_confirmation_creates_an_active_placement_with_acceptance_letter(): void
    {
        Storage::fake('local');
        $university = $this->createUniversity('CONFIRM');
        [$student, $user] = $this->createStudent($university, 'CONFIRM-001');
        $company = $student->prospectiveCompanies()->create([
            'name' => 'Accepted Host',
            'normalized_name' => 'accepted host',
            'industry' => 'Technology',
            'city' => 'Kampala',
            'sort_order' => 1,
        ]);
        $startDate = now()->addWeek()->toDateString();

        $this->actingAs($user)
            ->post('/student/placement-confirmation', [
                'prospective_company_id' => $company->id,
                'position' => 'Software Engineering Intern',
                'start_date' => $startDate,
                'days_per_week' => 5,
                'duration_months' => 3,
                'acceptance_letter' => UploadedFile::fake()->create('acceptance.pdf', 100),
            ])
            ->assertRedirect();

        $placement = Placement::where('student_id', $student->id)->firstOrFail();
        $organization = Organization::findOrFail($placement->organization_id);
        $this->assertSame($company->id, $placement->prospective_company_id);
        $this->assertSame('active', $placement->status);
        $this->assertSame($startDate, $placement->start_date->toDateString());
        $this->assertSame('Accepted Host', $organization->name);
        $this->assertSame('pending', $organization->status);
        $this->assertNotNull($placement->student_confirmed_at);
        Storage::disk('local')->assertExists($placement->acceptance_letter_path);

        $this->actingAs($user)
            ->post('/attendance/check-in')
            ->assertRedirect();
        $this->assertTrue(
            Attendance::where('placement_id', $placement->id)
                ->whereDate('attendance_date', now()->toDateString())
                ->exists()
        );

        $this->actingAs($user)
            ->postJson('/student/placement-confirmation', [
                'prospective_company_id' => $company->id,
                'position' => 'Software Engineering Intern',
                'start_date' => $startDate,
                'days_per_week' => 5,
                'duration_months' => 3,
                'acceptance_letter' => UploadedFile::fake()->create('second-acceptance.pdf', 100),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('prospective_company_id');
        $this->assertSame(1, Placement::where('student_id', $student->id)->count());

        $admin = $this->createUserWithRole('uni_admin', $university);
        $this->actingAs($admin)
            ->get('/placements')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('placements.0.id', $placement->id)
                ->where('placements.0.prospective_company.name', $company->name)
                ->where('placements.0.status', 'active')
            );
        $this->actingAs($admin)
            ->get("/placements/{$placement->id}/acceptance-letter")
            ->assertOk();

        $otherUniversity = $this->createUniversity('CONFIRM-OTHER');
        $otherAdmin = $this->createUserWithRole('uni_admin', $otherUniversity);
        $this->actingAs($otherAdmin)
            ->get("/placements/{$placement->id}/acceptance-letter")
            ->assertNotFound();
    }

    private function createUniversity(string $code): University
    {
        return University::create([
            'name' => "{$code} University",
            'code' => $code,
            'status' => 'active',
        ]);
    }

    private function createProgram(University $university): Program
    {
        $department = Department::firstOrCreate(
            ['university_id' => $university->id, 'code' => 'COMP'],
            ['name' => 'Computing', 'status' => 'active']
        );

        return Program::firstOrCreate(
            ['department_id' => $department->id, 'code' => 'CS'],
            [
                'name' => 'Computer Science',
                'award' => 'BSc',
                'duration_years' => 4,
                'status' => 'active',
            ]
        );
    }

    private function createStudent(University $university, string $studentNumber): array
    {
        $program = $this->createProgram($university);
        $user = User::factory()->create(['university_id' => $university->id]);
        $user->roles()->attach(Role::where('slug', 'student')->value('id'));
        $student = Student::create([
            'user_id' => $user->id,
            'program_id' => $program->id,
            'student_number' => $studentNumber,
            'year_of_study' => 2,
        ]);

        return [$student, $user];
    }

    private function createUserWithRole(string $roleSlug, University $university): User
    {
        $user = User::factory()->create(['university_id' => $university->id]);
        $user->roles()->attach(Role::where('slug', $roleSlug)->value('id'));

        return $user;
    }
}
