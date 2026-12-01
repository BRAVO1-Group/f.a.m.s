<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('supervisors', function (Blueprint $table) {
            $table->unsignedBigInteger('organization_id')->nullable()->change();
            $table->string('type')->default('organization');
            $table->foreignId('university_id')->nullable()->constrained()->nullOnDelete();
        });

        Schema::table('placements', function (Blueprint $table) {
            $table->foreignId('university_supervisor_id')
                ->nullable()
                ->constrained('supervisors')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('placements', function (Blueprint $table) {
            $table->dropForeign(['university_supervisor_id']);
            $table->dropColumn('university_supervisor_id');
        });

        Schema::table('supervisors', function (Blueprint $table) {
            $table->dropForeign(['university_id']);
            $table->dropColumn(['type', 'university_id']);
            $table->unsignedBigInteger('organization_id')->nullable(false)->change();
        });
    }
};
