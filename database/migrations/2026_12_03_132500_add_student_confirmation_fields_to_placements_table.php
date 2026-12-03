<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('placements', function (Blueprint $table) {
            $table->foreignId('prospective_company_id')
                ->nullable()
                ->after('organization_id')
                ->constrained('prospective_companies')
                ->nullOnDelete();
            $table->string('acceptance_letter_path')->nullable();
            $table->timestamp('student_confirmed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('placements', function (Blueprint $table) {
            $table->dropForeign(['prospective_company_id']);
            $table->dropColumn([
                'prospective_company_id',
                'acceptance_letter_path',
                'student_confirmed_at',
            ]);
        });
    }
};
