<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->string('verification_status')->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
        });

        Schema::table('milestones', function (Blueprint $table) {
            $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
        });

        DB::table('milestones')
            ->where('status', 'completed')
            ->whereNull('completed_by')
            ->update([
                'status' => 'under_review',
                'completed_at' => null,
            ]);
    }

    public function down(): void
    {
        Schema::table('milestones', function (Blueprint $table) {
            $table->dropForeign(['completed_by']);
            $table->dropColumn('completed_by');
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropColumn(['verification_status', 'reviewed_by', 'reviewed_at']);
        });
    }
};
