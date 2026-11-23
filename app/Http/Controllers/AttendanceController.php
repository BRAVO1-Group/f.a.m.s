<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\Placement;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AttendanceController extends Controller
{
    public function checkIn(Request $request)
    {
        $user = $request->user();
        $student = $user?->student;

        if (! $student) {
            return back()->withErrors(['message' => 'Only registered students can check in.']);
        }

        $activePlacement = $student->placements()->latest()->first();
        $today = Carbon::today()->toDateString();

        $attendance = Attendance::firstOrCreate(
            [
                'student_id' => $student->id,
                'attendance_date' => $today,
            ],
            [
                'placement_id' => $activePlacement?->id,
                'check_in' => now(),
                'status' => 'present',
                'remarks' => $request->input('remarks', 'Shift verified'),
            ]
        );

        if (! $attendance->wasRecentlyCreated && ! $attendance->check_in) {
            $attendance->update([
                'check_in' => now(),
                'status' => 'present',
            ]);
        }

        return $request->wantsJson()
            ? response()->json(['attendance' => $attendance], 200)
            : back()->with('success', 'Clocked in successfully.');
    }

    public function checkOut(Request $request)
    {
        $user = $request->user();
        $student = $user?->student;

        if (! $student) {
            return back()->withErrors(['message' => 'Only registered students can check out.']);
        }

        $today = Carbon::today()->toDateString();
        $attendance = Attendance::where('student_id', $student->id)
            ->where('attendance_date', $today)
            ->first();

        if (! $attendance) {
            $activePlacement = $student->placements()->latest()->first();
            $attendance = Attendance::create([
                'student_id' => $student->id,
                'placement_id' => $activePlacement?->id,
                'attendance_date' => $today,
                'check_in' => now()->subHours(8),
                'check_out' => now(),
                'status' => 'present',
                'remarks' => 'Shift completed',
            ]);
        } else {
            $attendance->update([
                'check_out' => now(),
            ]);
        }

        return $request->wantsJson()
            ? response()->json(['attendance' => $attendance], 200)
            : back()->with('success', 'Clocked out successfully.');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'student_id' => ['required', 'exists:students,id'],
            'placement_id' => ['nullable', 'exists:placements,id'],
            'attendance_date' => ['required', 'date'],
            'check_in' => ['nullable', 'date'],
            'check_out' => ['nullable', 'date'],
            'status' => ['nullable', 'string', 'in:present,late,absent,half_day'],
            'remarks' => ['nullable', 'string', 'max:500'],
        ]);

        $attendance = Attendance::updateOrCreate(
            [
                'student_id' => $validated['student_id'],
                'attendance_date' => $validated['attendance_date'],
            ],
            $validated
        );

        return $request->wantsJson()
            ? response()->json(['attendance' => $attendance], 201)
            : back()->with('success', 'Attendance record saved.');
    }

    public function update(Request $request, string $id)
    {
        $attendance = Attendance::findOrFail($id);

        $validated = $request->validate([
            'check_in' => ['nullable', 'date'],
            'check_out' => ['nullable', 'date'],
            'status' => ['nullable', 'string', 'in:present,late,absent,half_day'],
            'remarks' => ['nullable', 'string', 'max:500'],
        ]);

        $attendance->update($validated);

        return $request->wantsJson()
            ? response()->json(['attendance' => $attendance], 200)
            : back()->with('success', 'Attendance record updated.');
    }
}
