<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('attendances')) {
            Schema::create('attendances', function (Blueprint $table) {
                $table->id();
                $table->foreignId('student_id')->nullable()->constrained('students')->cascadeOnDelete();
                $table->foreignId('placement_id')->nullable()->constrained('placements')->nullOnDelete();
                $table->date('attendance_date');
                $table->timestamp('check_in')->nullable();
                $table->timestamp('check_out')->nullable();
                $table->string('status')->default('present'); // present, late, absent, half_day
                $table->text('remarks')->nullable();
                $table->timestamps();

                $table->unique(['student_id', 'attendance_date']);
            });

            return;
        }

        Schema::table('attendances', function (Blueprint $table) {
            if (! Schema::hasColumn('attendances', 'student_id')) {
                $table->foreignId('student_id')->nullable()->constrained('students')->cascadeOnDelete();
            }
            if (! Schema::hasColumn('attendances', 'status')) {
                $table->string('status')->default('present');
            }
            if (! Schema::hasColumn('attendances', 'remarks')) {
                $table->text('remarks')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
    }
};
