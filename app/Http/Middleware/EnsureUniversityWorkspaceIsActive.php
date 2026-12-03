<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUniversityWorkspaceIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (
            $user?->university_id
            && ! $user->roles()->where('slug', 'system_admin')->exists()
            && ! $user->university()->where('status', 'active')->exists()
        ) {
            abort(403, 'Your university workspace is suspended. Contact a system administrator.');
        }

        return $next($request);
    }
}
