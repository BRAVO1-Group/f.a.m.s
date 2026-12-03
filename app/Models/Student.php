<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Student extends Model
{
    protected $fillable = [
        'user_id',
        'program_id',
        'student_number',
        'phone',
        'year_of_study',
        'status',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function placements(): HasMany
    { 
        return $this->hasMany(Placement::class);
    }

    public function prospectiveCompanies(): HasMany
    {
        return $this->hasMany(ProspectiveCompany::class)->orderBy('sort_order');
    }

    public function supervisorVerificationRequests(): HasMany
    {
        return $this->hasMany(HostSupervisorVerificationRequest::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function evaluations(): HasMany
    {
        return $this->hasMany(Evaluation::class);
    }
}
