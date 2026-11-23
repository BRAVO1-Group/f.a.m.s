<?php

namespace Database\Seeders;

use App\Models\Attendance;
use App\Models\Evaluation;
use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class AttendanceAndEvaluationSeeder extends Seeder
{
    public function run(): void
    {
        $students = Student::with('placements')->get();

        foreach ($students as $student) {
            $placement = $student->placements->first();

            // Create past attendances
            for ($i = 10; $i >= 1; $i--) {
                $date = Carbon::now()->subWeekdays($i)->toDateString();
                Attendance::firstOrCreate(
                    [
                        'student_id' => $student->id,
                        'attendance_date' => $date,
                    ],
                    [
                        'placement_id' => $placement?->id,
                        'check_in' => Carbon::parse("$date 08:45:00"),
                        'check_out' => Carbon::parse("$date 17:15:00"),
                        'status' => 'present',
                        'remarks' => 'Regular shift completed on schedule.',
                    ]
                );
            }

            // Create evaluation
            if ($placement) {
                Evaluation::firstOrCreate(
                    [
                        'student_id' => $student->id,
                        'period' => 'Mid-Term',
                    ],
                    [
                        'supervisor_id' => $placement->supervisor_id,
                        'placement_id' => $placement->id,
                        'technical' => 4.8,
                        'punctuality' => 4.5,
                        'communication' => 4.7,
                        'problem_solving' => 4.9,
                        'score' => 4.7,
                        'grade' => 'A (Distinction)',
                        'recommendation' => 'full_time_offer',
                        'comments' => 'Demonstrates great professionalism, technical curiosity, and collaborative spirit.',
                    ]
                );
            }
        }
    }
}
