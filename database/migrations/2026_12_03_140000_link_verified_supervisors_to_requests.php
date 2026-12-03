<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('host_supervisor_verification_requests', function (Blueprint $table) {
            $table->foreignId('verified_supervisor_id')
                ->nullable()
                ->constrained('supervisors')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('host_supervisor_verification_requests', function (Blueprint $table) {
            $table->dropForeign(['verified_supervisor_id']);
            $table->dropColumn('verified_supervisor_id');
        });
    }
};
