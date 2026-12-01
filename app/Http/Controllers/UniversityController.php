<?php

namespace App\Http\Controllers;
use Illuminate\Http\Request;
use App\Models\University;
use Inertia\Inertia;

class UniversityController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $this->authorizeManagement();
        $universities = University::withCount('departments')->get()->latest();
        return Inertia::render('admin/universities', compact('universities'));
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $this->authorizeManagement();
        return Inertia::render('admin/universities/create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $this->authorizeManagement();
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $this->authorizeManagement();
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        $this->authorizeManagement();
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $this->authorizeManagement();
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $this->authorizeManagement();
        //
    }

    private function authorizeManagement(): void
    {
        abort_unless(
            in_array(
                DashboardController::primaryRole(auth()->user()->roles()->pluck('slug')),
                ['uni_admin', 'system_admin'],
                true
            ),
            403,
            'You are not allowed to manage universities.'
        );
    }
}
