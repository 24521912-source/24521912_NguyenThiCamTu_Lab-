/** What each role may do. The assignment of roles to users exists only in PostgreSQL. */
export const ROLE_NAMES = ['member', 'moderator', 'admin'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export type Permission = 'feed:read' | 'content:write' | 'content:moderate' | 'audit:read' | 'roles:manage';

const MEMBER: Permission[] = ['feed:read', 'content:write'];
const MODERATOR: Permission[] = [...MEMBER, 'content:moderate', 'audit:read'];

const PERMISSIONS: Record<RoleName, readonly Permission[]> = {
  member: MEMBER,
  moderator: MODERATOR,
  admin: [...MODERATOR, 'roles:manage'],
};

/** Unknown role names grant nothing. */
export function permissionsOf(roles: readonly string[]): Permission[] {
  return [...new Set(ROLE_NAMES.filter((name) => roles.includes(name)).flatMap((name) => PERMISSIONS[name]))];
}
