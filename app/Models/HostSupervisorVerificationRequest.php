<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HostSupervisorVerificationRequest extends Model
{
    protected $fillable = [
        'university_id',
        'student_id',
        'prospective_company_id',
        'supervisor_name',
        'job_title',
        'email',
        'phone',
        'status',
        'reviewed_by',
        'reviewed_at',
        'review_note',
        'verified_supervisor_id',
    ];

    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }

    public function university(): BelongsTo
    {
        return $this->belongsTo(University::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function prospectiveCompany(): BelongsTo
    {
        return $this->belongsTo(ProspectiveCompany::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function verifiedSupervisor(): BelongsTo
    {
        return $this->belongsTo(Supervisor::class, 'verified_supervisor_id');
    }
}
