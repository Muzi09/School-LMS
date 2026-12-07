import {
  ShieldCheck,
  GraduationCap,
  Briefcase,
  MessageSquare,
  CalendarDays,
  School,
} from "lucide-react"
import { Permission } from "@/lib/permissions"

export const sidebarNavGroups = [
  {
    id: "communication",
    label: "Communication",
    items: [
      {
        title: "Chat",
        description: "Real-time direct messaging with school teachers, students, and staff.",
        url: "/chat",
        icon: MessageSquare,
      },
    ],
  },
  {
    id: "academic",
    label: "Academic",
    items: [
      {
        title: "Time Table",
        description: "Manage weekly class schedules and teacher assignments.",
        url: "/timetable",
        icon: CalendarDays,
        permission: Permission.VIEW_TIMETABLE,
      },
    ],
  },
  {
    id: "management",
    label: "User Management",
    items: [
      {
        title: "Manage Staff",
        description: "Manage teaching and administrative staff, credentials, and staff profiles.",
        url: "/staff",
        icon: Briefcase,
        permission: Permission.MANAGE_STAFF,
      },
      {
        title: "Manage Students",
        description: "Register students, academic placement, sections, and guardian contact details.",
        url: "/students",
        icon: GraduationCap,
        permission: Permission.VIEW_STUDENT,
      },
      {
        title: "Staff access",
        description: "Set individual timetable and staff management permissions.",
        url: "/staff-access",
        icon: ShieldCheck,
        permission: Permission.MANAGE_SCHOOL,
      },
      {
        title: "Manage School",
        description: "Manage school classes, sections, wings, and teacher assignments.",
        url: "/manage-school",
        icon: School,
        permission: Permission.MANAGE_SCHOOL,
      },
    ],
  },
  // {
  //   id: "academic",
  //   label: "Academic Suite",
  //   items: [
  //     {
  //       title: "Assignments",
  //       description: "Create, distribute, and grade assignments across active course sections.",
  //       url: "/assignments",
  //       icon: FileCheck2,
  //     },
  //     {
  //       title: "Gradebook",
  //       description: "Track student academic performance, grading thresholds, and term scores.",
  //       url: "/gradebook",
  //       icon: Award,
  //     },
  //     {
  //       title: "Attendance",
  //       description: "Daily attendance tracking, check-in rate records, and leave management.",
  //       url: "/attendance",
  //       icon: Clock,
  //     },
  //   ],
  // },
  // {
  //   id: "admin",
  //   label: "Administration",
  //   items: [
  //     {
  //       title: "Analytics & Reports",
  //       description: "Institutional performance metrics, enrollment trends, and reporting.",
  //       url: "/analytics",
  //       icon: BarChart3,
  //     },
  //     {
  //       title: "User Permissions",
  //       description: "Configure role-based access control, security policies, and permissions.",
  //       url: "/permissions",
  //       icon: ShieldCheck,
  //     },
  //   ],
  // },
]

export function getRouteMeta(pathname) {
  if (pathname === "/my-profile" || pathname.startsWith("/my-profile/")) {
    return {
      groupLabel: "Account",
      title: "My Profile",
      description: "View your profile details and update your account password.",
    }
  }

  for (const group of sidebarNavGroups) {
    const item = group.items.find((i) => {
      if (i.url === "/") return pathname === "/"
      return pathname === i.url || pathname.startsWith(`${i.url}/`)
    })
    if (item) {
      return {
        groupLabel: group.label,
        title: item.title,
        description: item.description,
        icon: item.icon,
      }
    }
  }

  return {
    groupLabel: "Overview",
    title: "School LMS",
    description: "Enterprise Academic Management System",
  }
}
