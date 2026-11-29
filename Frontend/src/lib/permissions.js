export const Permission = {
  // Staff management
  MANAGE_STAFF: "MANAGE_STAFF",
  VIEW_STAFF: "VIEW_STAFF",
  CREATE_STAFF: "CREATE_STAFF",
  UPDATE_STAFF: "UPDATE_STAFF",
  DELETE_STAFF: "DELETE_STAFF",
  RESEND_STAFF_SETUP: "RESEND_STAFF_SETUP",

  // Email setup
  EMAIL_SETUP: "MANAGE_EMAIL_SETUP",

  // Student management
  MANAGE_STUDENT: "MANAGE_STUDENTS",
  VIEW_STUDENT: "VIEW_STUDENTS",

  // Dashboard & general
  STAFF_DASHBOARD_ACCESS: "STAFF_DASHBOARD_ACCESS",
  PRINCIPAL_DASHBOARD_ACCESS: "PRINCIPAL_DASHBOARD_ACCESS",

  // Timetable
  EXPORT_TIMETABLE: "EXPORT_TIMETABLE",
  VIEW_TIMETABLE: "VIEW_TIMETABLE",
  MANAGE_TIMETABLE: "MANAGE_TIMETABLE",

  // School Management
  MANAGE_SCHOOL: "MANAGE_SCHOOL",
}

/** Read effective grants from the authenticated school profile.
 * @param {{permissions?: string[]} | null | undefined} user
 * @param {string} permission
 */
export function hasPermission(user, permission) {
  return user?.permissions?.includes(permission) === true
}
