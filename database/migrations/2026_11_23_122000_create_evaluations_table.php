<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('evaluations')) {
            Schema::create('evaluations', function (Blueprint $table) {
                $table->id();
                $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $table->foreignId('supervisor_id')->nullable()->constrained('supervisors')->nullOnDelete();
                $table->foreignId('placement_id')->nullable()->constrained('placements')->nullOnDelete();
                $table->string('period')->default('Mid-Term'); // Mid-Term, Final Assessment
                $table->decimal('technical', 3, 1)->default(5.0);
                $table->decimal('punctuality', 3, 1)->default(5.0);
                $table->decimal('communication', 3, 1)->default(5.0);
                $table->decimal('problem_solving', 3, 1)->default(5.0);
                $table->decimal('score', 4, 1)->default(5.0);
                $table->string('grade')->default('A (Distinction)');
                $table->string('recommendation')->default('full_time_offer');
                $table->text('comments')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluations');
    }
};
