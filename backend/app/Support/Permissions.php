<?php

namespace App\Support;

use App\Models\GymProfile;
use App\Models\User;

class Permissions
{
    /** @return array<string, array{0: string, 1: string, 2: list<string>}> */
    public static function catalog(): array
    {
        return config('permissions.permissions', []);
    }

    /** @return array<string, string> */
    public static function roles(): array
    {
        return config('permissions.roles', []);
    }

    /** @return list<string> */
    public static function superRoles(): array
    {
        return config('permissions.super_roles', ['admin', 'owner']);
    }

    /**
     * Effective role grants per permission: stored overrides win over the
     * catalog defaults. Result shape: [permission => [role, ...]].
     *
     * @return array<string, list<string>>
     */
    public static function matrix(): array
    {
        static $cache = null;
        if ($cache !== null) {
            return $cache;
        }

        try {
            $overrides = (array) data_get(GymProfile::current()->settings, 'role_permissions', []);
        } catch (\Throwable) {
            $overrides = [];
        }

        $matrix = [];
        foreach (self::catalog() as $permission => [, , $defaults]) {
            $matrix[$permission] = array_values(array_intersect(
                $overrides[$permission] ?? $defaults,
                array_keys(self::roles())
            ));
        }

        return $cache = $matrix;
    }

    /** Roles granted a permission after overrides. */
    public static function rolesFor(string $permission): array
    {
        return self::matrix()[$permission] ?? [];
    }

    public static function userCan(User $user, string $permission): bool
    {
        if ($user->hasRole(...self::superRoles())) {
            return true;
        }

        return count(array_intersect($user->allRoles(), self::rolesFor($permission))) > 0;
    }

    /** Grouped matrix for the admin UI: module => [label, permissions]. */
    public static function grouped(): array
    {
        $matrix = self::matrix();
        $modules = [];

        foreach (self::catalog() as $permission => [$module, $label]) {
            $modules[$module][] = [
                'key' => $permission,
                'label' => $label,
                'roles' => $matrix[$permission] ?? [],
            ];
        }

        return $modules;
    }
}
