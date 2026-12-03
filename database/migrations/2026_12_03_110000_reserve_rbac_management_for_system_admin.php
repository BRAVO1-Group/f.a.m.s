<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        $permissionId = DB::table('permissions')
            ->where('slug', 'rbac:manage')
            ->value('id');

        if (! $permissionId) {
            return;
        }

        $systemAdminRoleId = DB::table('roles')
            ->where('slug', 'system_admin')
            ->value('id');

        if ($systemAdminRoleId) {
            DB::table('permission_role')
                ->where('permission_id', $permissionId)
                ->where('role_id', '!=', $systemAdminRoleId)
                ->delete();
            DB::table('permission_role')->insertOrIgnore([
                'role_id' => $systemAdminRoleId,
                'permission_id' => $permissionId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        } else {
            DB::table('permission_role')
                ->where('permission_id', $permissionId)
                ->delete();
        }
    }

    public function down(): void
    {
        $permissionId = DB::table('permissions')
            ->where('slug', 'rbac:manage')
            ->value('id');
        $universityAdminRoleId = DB::table('roles')
            ->where('slug', 'uni_admin')
            ->value('id');

        if ($permissionId && $universityAdminRoleId) {
            DB::table('permission_role')->insertOrIgnore([
                'role_id' => $universityAdminRoleId,
                'permission_id' => $permissionId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
};
