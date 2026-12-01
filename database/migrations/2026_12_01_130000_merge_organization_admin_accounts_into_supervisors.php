<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            !Schema::hasTable('roles')
            || !Schema::hasTable('role_user')
            || !Schema::hasTable('supervisors')
            || !Schema::hasTable('users')
            || !Schema::hasColumn('users', 'organization_id')
        ) {
            return;
        }

        $legacyRoleId = DB::table('roles')->where('slug', 'org_admin')->value('id');
        if (!$legacyRoleId) {
            return;
        }

        DB::table('roles')->where('id', $legacyRoleId)->update([
            'name' => 'Legacy Organization Administrator (Review)',
            'description' => 'Deprecated role retained for accounts awaiting organization review.',
            'updated_at' => now(),
        ]);

        $legacyUsers = DB::table('users')
            ->join('role_user', 'users.id', '=', 'role_user.user_id')
            ->where('role_user.role_id', $legacyRoleId)
            ->select('users.id', 'users.organization_id')
            ->get();

        $usersNeedingReview = $legacyUsers->whereNull('organization_id')->count();
        $eligibleUsers = $legacyUsers->whereNotNull('organization_id');

        if ($eligibleUsers->isNotEmpty()) {
            $supervisorRoleId = DB::table('roles')->where('slug', 'supervisor')->value('id');
            if (!$supervisorRoleId) {
                throw new \RuntimeException(
                    'Cannot merge organization administrators: the supervisor role has not been seeded.'
                );
            }
        } else {
            $supervisorRoleId = null;
        }

        $now = now();
        $convertedCount = 0;

        DB::transaction(function () use (
            $eligibleUsers,
            $legacyRoleId,
            $supervisorRoleId,
            $now,
            &$convertedCount,
            &$usersNeedingReview
        ): void {
            foreach ($eligibleUsers as $legacyUser) {
                $profile = DB::table('supervisors')
                    ->where('user_id', $legacyUser->id)
                    ->first();

                if (
                    $profile
                    && (
                        ($profile->type ?? 'organization') !== 'organization'
                        || (
                            $profile->organization_id
                            && (int) $profile->organization_id !== (int) $legacyUser->organization_id
                        )
                    )
                ) {
                    $usersNeedingReview++;
                    continue;
                }

                if ($profile) {
                    DB::table('supervisors')
                        ->where('id', $profile->id)
                        ->update([
                            'type' => 'organization',
                            'organization_id' => $legacyUser->organization_id,
                            'university_id' => null,
                            'updated_at' => $now,
                        ]);
                } else {
                    DB::table('supervisors')->insert([
                        'user_id' => $legacyUser->id,
                        'type' => 'organization',
                        'organization_id' => $legacyUser->organization_id,
                        'university_id' => null,
                        'job_title' => 'Host Field Supervisor',
                        'status' => 'active',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }

                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $legacyUser->id,
                    'role_id' => $supervisorRoleId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                DB::table('role_user')
                    ->where('user_id', $legacyUser->id)
                    ->where('role_id', $legacyRoleId)
                    ->delete();

                $convertedCount++;
            }
        });

        if ($usersNeedingReview > 0) {
            Log::warning(
                'Some legacy organization administrator accounts were left unchanged for manual review.',
                ['account_count' => $usersNeedingReview]
            );
        }

        Log::info('Merged eligible organization administrator accounts into field supervisors.', [
            'converted_count' => $convertedCount,
        ]);
    }

    public function down(): void
    {
        // Account and supervisor data changes are intentionally not reversed.
    }
};
