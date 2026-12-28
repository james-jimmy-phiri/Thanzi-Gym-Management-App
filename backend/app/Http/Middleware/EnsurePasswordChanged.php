<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    /**
     * Route name patterns a user flagged for a password change may still reach.
     *
     * @var list<string>
     */
    private const ALLOWED = [
        'profile.*',
        'password.*',
        'logout',
        'verification.*',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user?->must_change_password && ! $request->routeIs(...self::ALLOWED)) {
            return redirect()->route('password.change');
        }

        return $next($request);
    }
}
