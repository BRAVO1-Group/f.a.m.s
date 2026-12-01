<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Role;
use App\Models\Supervisor;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrganizationAdminMergeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_org_admin_with_an_organization_becomes_a_scoped_field_supervisor(): void
    {
        $organization = Organization::create(['name' => 'Host Org']);
        $user = User::factory()->create(['organization_id' => $organization->id]);
        $user->roles()->attach(Role::where('slug', 'org_admin')->value('id'));

        $migration = require database_path(
            'migrations/2026_12_01_130000_merge_organization_admin_accounts_into_supervisors.php'
        );
        $migration->up();

        $user->refresh();
        $this->assertTrue($user->roles()->where('slug', 'supervisor')->exists());
        $this->assertFalse($user->roles()->where('slug', 'org_admin')->exists());
        $this->assertDatabaseHas('supervisors', [
            'user_id' => $user->id,
            'type' => 'organization',
            'organization_id' => $organization->id,
            'university_id' => null,
        ]);
        $this->assertFalse(
            Role::where('slug', 'supervisor')
                ->firstOrFail()
                ->permissions()
                ->where('slug', 'supervisors:create')
                ->exists()
        );
        $this->assertSame(
            'Legacy Organization Administrator (Review)',
            Role::where('slug', 'org_admin')->value('name')
        );
    }

    public function test_org_admin_without_an_organization_is_left_for_manual_review(): void
    {
        $user = User::factory()->create(['organization_id' => null]);
        $user->roles()->attach(Role::where('slug', 'org_admin')->value('id'));

        $migration = require database_path(
            'migrations/2026_12_01_130000_merge_organization_admin_accounts_into_supervisors.php'
        );
        $migration->up();

        $this->assertTrue($user->roles()->where('slug', 'org_admin')->exists());
        $this->assertFalse($user->roles()->where('slug', 'supervisor')->exists());
        $this->assertDatabaseMissing('supervisors', ['user_id' => $user->id]);
    }
}
