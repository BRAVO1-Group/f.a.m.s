<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Evaluation extends Model
{
    protected $fillable = [
        'student_id',
        'supervisor_id',
        'placement_id',
        'period',
        'technical',
        'punctuality',
        'communication',
        'problem_solving',
        'score',
        'grade',
        'recommendation',
        'comments',
    ];

    protected function casts(): array
    {
        return [
            'technical' => 'float',
            'punctuality' => 'float',
            'communication' => 'float',
            'problem_solving' => 'float',
            'score' => 'float',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function supervisor(): BelongsTo
    {
        return $this->belongsTo(Supervisor::class);
    }

    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }
}
