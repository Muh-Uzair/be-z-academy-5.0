import { Types } from "mongoose";
import AppError from "../utils/appError";
import type {
  DashboardPeriod,
  DashboardAuthUser,
  AdminDashboardData,
  AdminDashboardStats,
  InstructorDashboardData,
  InstructorDashboardStats,
  StudentDashboardData,
  StudentDashboardStats,
} from "../types/dashboardType";
import {
  getAdminCommissionTotal,
  getDateRange,
  getInstructorAdminCommission,
  getInstructorAverageRating,
  getInstructorCoursePerformance,
  getInstructorEnrollmentsTrend,
  getInstructorRecentReviews,
  getInstructorRevenueByCourse,
  getInstructorTotalCourses,
  getInstructorTotalRevenue,
  getInstructorTotalStudents,
  getRecentUsers,
  getRevenueTrend,
  getStudentAverageCompletionPercentage,
  getStudentCompletedCourses,
  getStudentContinueWatching,
  getStudentEnrolledCourses,
  getStudentRecentReviews,
  getStudentRecentTransactions,
  getStudentTotalWatchTime,
  getTopPerformingCourses,
  getTotalCourses,
  getTotalInstructors,
  getTotalRevenue,
  getTotalStudents,
  getUserGrowth,
} from "../utils/dashboardUtil";

// ─── Main Service Functions ───────────────────────────────────────────────────

// FUNCTION
export const getAdminDashboardService = async (
  _user: DashboardAuthUser | undefined,
  period: DashboardPeriod,
): Promise<AdminDashboardData> => {
  const startDate = getDateRange(period);

  // Run all queries in parallel for performance
  const [
    totalRevenue,
    adminCommission,
    totalStudents,
    totalInstructors,
    totalCourses,
    revenueTrend,
    userGrowth,
    topPerformingCourses,
    recentUsers,
  ] = await Promise.all([
    getTotalRevenue(startDate),
    getAdminCommissionTotal(startDate),
    getTotalStudents(startDate),
    getTotalInstructors(startDate),
    getTotalCourses(startDate),
    getRevenueTrend(period, startDate),
    getUserGrowth(period, startDate),
    getTopPerformingCourses(startDate),
    getRecentUsers(),
  ]);

  const stats: AdminDashboardStats = {
    totalRevenue,
    adminCommission,
    totalStudents,
    totalInstructors,
    totalCourses,
  };

  return {
    stats,
    revenueTrend,
    userGrowth,
    topPerformingCourses,
    recentUsers,
  };
};

// FUNCTION
export const getInstructorDashboardService = async (
  user: DashboardAuthUser | undefined,
  period: DashboardPeriod,
): Promise<InstructorDashboardData> => {
  if (!user?.id) {
    throw new AppError(401, "You are not logged in. Please sign in to continue");
  }

  const instructorId = new Types.ObjectId(user.id);
  const startDate = getDateRange(period);

  const [
    totalRevenue,
    adminCommission,
    totalStudents,
    totalCourses,
    averageRating,
    revenueByCourse,
    enrollmentsTrend,
    coursePerformance,
    recentReviews,
  ] = await Promise.all([
    getInstructorTotalRevenue(instructorId, startDate),
    getInstructorAdminCommission(instructorId, startDate),
    getInstructorTotalStudents(instructorId, startDate),
    getInstructorTotalCourses(instructorId),
    getInstructorAverageRating(instructorId),
    getInstructorRevenueByCourse(instructorId, startDate),
    getInstructorEnrollmentsTrend(instructorId, period, startDate),
    getInstructorCoursePerformance(instructorId),
    getInstructorRecentReviews(instructorId),
  ]);

  const stats: InstructorDashboardStats = {
    totalRevenue,
    adminCommission,
    totalStudents,
    totalCourses,
    averageRating,
  };

  return {
    stats,
    revenueByCourse,
    enrollmentsTrend,
    coursePerformance,
    recentReviews,
  };
};

// FUNCTION
export const getStudentDashboardService = async (
  user: DashboardAuthUser | undefined,
): Promise<StudentDashboardData> => {
  if (!user?.id) {
    throw new AppError(401, "You are not logged in. Please sign in to continue");
  }

  const studentId = new Types.ObjectId(user.id);

  const [
    enrolledCourses,
    completedCourses,
    averageCompletionPercentage,
    totalWatchTime,
    continueWatching,
    recentTransactions,
    recentReviews,
  ] = await Promise.all([
    getStudentEnrolledCourses(studentId),
    getStudentCompletedCourses(studentId),
    getStudentAverageCompletionPercentage(studentId),
    getStudentTotalWatchTime(studentId),
    getStudentContinueWatching(studentId),
    getStudentRecentTransactions(studentId),
    getStudentRecentReviews(studentId),
  ]);

  const stats: StudentDashboardStats = {
    enrolledCourses,
    completedCourses,
    averageCompletionPercentage,
    totalWatchTime,
  };

  return {
    stats,
    continueWatching,
    recentTransactions,
    recentReviews,
  };
};
