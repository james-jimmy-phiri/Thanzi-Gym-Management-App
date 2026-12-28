import { User } from '@/types';

export function userRoles(user?: User | null): string[] {
    if (!user) {
        return [];
    }

    return user.roles ?? (user.role ? [user.role] : []);
}

export function hasAnyRole(
    user: User | null | undefined,
    ...allowed: string[]
): boolean {
    return userRoles(user).some((role) => allowed.includes(role));
}
