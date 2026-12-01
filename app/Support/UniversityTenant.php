<?php

namespace App\Support;

use App\Http\Controllers\DashboardController;
use App\Models\Placement;
use App\Models\Program;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class UniversityTenant
{
    public static function idFor(User $user): ?int
    {
        if (DashboardController::primaryRole($user->roles()->pluck('slug')) !== 'uni_admin') {
            return null;
        }

        abort_unless($user->university_id, 403, 'Your account is not linked to a university workspace.');

        return (int) $user->university_id;
    }

    public static function students(User $user): Builder
    {
        $query = Student::query();
        $universityId = self::idFor($user);

        if ($universityId) {
            $query->whereHas(
                'program.department',
                fn ($departmentQuery) => $departmentQuery->where('university_id', $universityId)
            );
        }

        return $query;
    }

    public static function programs(User $user): Builder
    {
        $query = Program::query();
        $universityId = self::idFor($user);

        if ($universityId) {
            $query->whereHas(
                'department',
                fn ($departmentQuery) => $departmentQuery->where('university_id', $universityId)
            );
        }

        return $query;
    }

    public static function placements(User $user): Builder
    {
        $query = Placement::query();
        $universityId = self::idFor($user);

        if ($universityId) {
            $query->whereHas(
                'student.program.department',
                fn ($departmentQuery) => $departmentQuery->where('university_id', $universityId)
            );
        }

        return $query;
    }

    public static function supervisors(User $user): Builder
    {
        $query = Supervisor::query();
        $universityId = self::idFor($user);

        if ($universityId) {
            $query->where('university_id', $universityId);
        }

        return $query;
    }

    public static function assertStudent(User $user, Student $student): void
    {
        abort_unless(
            self::students($user)->whereKey($student->id)->exists(),
            404
        );
    }

    public static function assertSupervisor(User $user, Supervisor $supervisor): void
    {
        abort_unless(
            self::supervisors($user)->whereKey($supervisor->id)->exists(),
            404
        );
    }
}
