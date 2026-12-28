<?php

namespace App\Http\Middleware;

use App\Support\Permissions;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        abort_unless($user && $user->isActive(), 403, 'Account is not active.');
        abort_unless(
            collect($permissions)->contains(fn (string $p) => Permissions::userCan($user, $p)),
            403,
            'You do not have permission for this action.'
        );

        return $next($request);
    }
}
