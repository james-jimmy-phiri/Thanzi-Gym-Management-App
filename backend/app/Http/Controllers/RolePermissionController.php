<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Support\Permissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RolePermissionController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Access/Roles', [
            'modules' => Permissions::grouped(),
            'roles' => Permissions::roles(),
            'superRoles' => Permissions::superRoles(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validRoles = array_keys(Permissions::roles());
        $validPermissions = array_keys(Permissions::catalog());

        $data = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['array'],
            'permissions.*.*' => ['string', 'in:'.implode(',', $validRoles)],
        ]);

        $clean = [];
        foreach ($data['permissions'] as $permission => $roles) {
            if (! in_array($permission, $validPermissions, true)) {
                continue;
            }
            $clean[$permission] = array_values(array_unique(array_intersect($roles, $validRoles)));
        }

        $gym = GymProfile::current();
        $settings = $gym->settings ?? [];
        $before = $settings['role_permissions'] ?? [];

        $gym->update([
            'settings' => array_merge($settings, ['role_permissions' => $clean]),
        ]);

        AuditLog::record('permissions.updated', GymProfile::class, $gym->id, ['role_permissions' => $before], ['role_permissions' => $clean]);

        return back()->with('success', 'Role permissions saved.');
    }
}
