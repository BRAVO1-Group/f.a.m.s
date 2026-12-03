<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Placement extends Model
{
    protected $fillable = [
        'student_id',
        'organization_id',
        'prospective_company_id',
        'supervisor_id',
        'university_supervisor_id',
        'start_date',
        'end_date',
        'days_per_week',
        'duration_months',
        'required_days',
        'status',
        'description',
        'acceptance_letter_path',
        'student_confirmed_at',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'student_confirmed_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function prospectiveCompany(): BelongsTo
    {
        return $this->belongsTo(ProspectiveCompany::class);
    }

    public function supervisor(): BelongsTo
    {
        return $this->belongsTo(Supervisor::class);
    }

    public function universitySupervisor(): BelongsTo
    {
        return $this->belongsTo(Supervisor::class, 'university_supervisor_id');
    }

    public function logbooks(): HasMany
    {
        return $this->hasMany(Logbook::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function milestones(): HasMany
    {
        return $this->hasMany(Milestone::class);
    }
}