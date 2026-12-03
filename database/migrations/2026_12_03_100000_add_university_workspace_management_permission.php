<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        $permissionId = DB::table('permissions')
            ->where('slug', 'universities:manage')
            ->value('id');

        if ($permissionId) {
            DB::table('permissions')
                ->where('id', $permissionId)
                ->update([
                    'name' => 'Manage University Workspaces',
                    'description' => 'Create, edit, suspend, and reactivate university workspaces',
                    'category' => 'Platform Administration',
                    'updated_at' => $now,
                ]);
        } else {
            $permissionId = DB::table('permissions')->insertGetId([
                'name' => 'Manage University Workspaces',
                'slug' => 'universities:manage',
                'description' => 'Create, edit, suspend, and reactivate university workspaces',
                'category' => 'Platform Administration',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $systemAdminRoleId = DB::table('roles')
            ->where('slug', 'system_admin')
            ->value('id');

        if ($systemAdminRoleId) {
            DB::table('permission_role')->insertOrIgnore([
                'role_id' => $systemAdminRoleId,
                'permission_id' => $permissionId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        $permissionId = DB::table('permissions')
            ->where('slug', 'universities:manage')
            ->value('id');

        if ($permissionId) {
            DB::table('permission_role')
                ->where('permission_id', $permissionId)
                ->delete();
            DB::table('permissions')->where('id', $permissionId)->delete();
        }
    }
};
