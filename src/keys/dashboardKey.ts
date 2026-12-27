import type { DashboardPeriod } from "../types/dashboardType";

// Every admin sees the same dashboard. Almost every write affects it, so it is
// only cleared when an admin verifies a user. Otherwise it just expires.
export const ADMIN_DASHBOARD_CACHE_GROUP = "dashboard:admin";

// Instructor and student dashboards are private, so each user has their own group
export const getInstructorDashboardCacheGroup = (instructorId: string): string =>
  `dashboard:instructor:${instructorId}`;

export const getStudentDashboardCacheGroup = (studentId: string): string =>
  `dashboard:student:${studentId}`;

export const STUDENT_DASHBOARD_KEY = "overview";

export const getDashboardKey = (period: DashboardPeriod): string =>
  `period:${period}`;
