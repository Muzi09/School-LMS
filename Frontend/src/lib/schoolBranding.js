export const DEFAULT_SCHOOL_NAME = "Ideal International School"

/**
 * Resolves the school display name from the authenticated user profile.
 */
export function getSchoolDisplayName(user) {
  return user?.school_name && user.school_name !== "Apex Academy"
    ? user.school_name
    : DEFAULT_SCHOOL_NAME
}

/**
 * Resolves the human-readable role label for the authenticated user.
 */
export function getUserRoleLabel(user) {
  if (user?.role === 1) return "Principal"
  if (user?.role === 2) return "Staff"
  return "School Admin"
}
