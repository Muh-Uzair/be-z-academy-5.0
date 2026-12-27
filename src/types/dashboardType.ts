import { z } from "zod";
import { Types } from "mongoose";
import { Role } from "../models/userModel";
import { TransactionType } from "../models/transactionModel";
import type { EnrollmentType } from "../models/enrollmentModel";
import type { ReviewType } from "../models/reviewModel";
import { dashboardQuerySchema } from "../validations/dashboardValidation";

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
export type DashboardPeriod = DashboardQuery["period"];

// ─── Populated Documents ──────────────────────────────────────────────────────
// What the dashboard queries return after populate(). A reference is null if its
// document was deleted.

export interface PopulatedUser {
  _id: Types.ObjectId;
  fullName: string;
  avatarKey?: string | null;
}

export interface PopulatedCourse {
  _id: Types.ObjectId;
  title: string;
  thumbnailKey?: string;
  totalDurationInMinutes?: number;
}

export type PopulatedReview = Omit<
  ReviewType,
  "reviewBy" | "course" | "instructor"
> & {
  _id: Types.ObjectId;
  reviewBy: PopulatedUser | null;
  course: PopulatedCourse | null;
  instructor: PopulatedUser | null;
};

export type PopulatedEnrollment = Omit<
  EnrollmentType,
  "course" | "instructor"
> & {
  _id: Types.ObjectId;
  course: PopulatedCourse | null;
  instructor: PopulatedUser | null;
};

export type PopulatedTransaction = Omit<
  TransactionType,
  "course" | "courseDetails" | "instructor"
> & {
  _id: Types.ObjectId;
  course: PopulatedCourse | null;
  courseDetails: PopulatedCourse | null;
  instructor: PopulatedUser | null;
};

export interface DashboardAuthUser {
  id: string;
  role: Role;
}

// ─── Admin Dashboard Types ────────────────────────────────────────────────────

export interface AdminDashboardStats {
  totalRevenue: number;
  adminCommission: number;
  totalStudents: number;
  totalInstructors: number;
  totalCourses: number;
}

export interface TopPerformingCourse {
  // The $group _id of the aggregation, still an ObjectId here.
  courseId: Types.ObjectId;
  title: string;
  instructorName: string;
  enrollmentsInPeriod: number;
  averageRating: number;
  adminCommissionEarned: number;
}

export interface AdminRecentUser {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  role: Role;
  isVerified: boolean;
  createdAt: Date;
}

export interface AdminDashboardData {
  stats: AdminDashboardStats;
  revenueTrend: Record<string, number>;
  userGrowth: Record<string, number>;
  topPerformingCourses: TopPerformingCourse[];
  recentUsers: AdminRecentUser[];
}

// ─── Instructor Dashboard Types ───────────────────────────────────────────────

export interface InstructorDashboardStats {
  totalRevenue: number;
  adminCommission: number;
  totalStudents: number;
  totalCourses: number;
  averageRating: number;
}

export interface InstructorRevenueByCourse {
  courseId: string;
  title: string;
  courseTitle: string;
  revenue: number;
}

export interface InstructorCoursePerformance {
  courseId: string;
  title: string;
  courseTitle: string;
  isVerified: boolean;
  enrollments: number;
  rating: number;
  avgCompletion: number;
  revenue: number;
}

export interface InstructorRecentReview {
  reviewId: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  studentAvatarUrl: string | null;
  rating: number;
  review: string;
  feedback: string;
  createdAt: Date;
}

export interface InstructorDashboardData {
  stats: InstructorDashboardStats;
  revenueByCourse: InstructorRevenueByCourse[];
  enrollmentsTrend: Record<string, number>;
  coursePerformance: InstructorCoursePerformance[];
  recentReviews: InstructorRecentReview[];
}

// ─── Student Dashboard Types ──────────────────────────────────────────────────

export interface StudentDashboardStats {
  enrolledCourses: number;
  completedCourses: number;
  averageCompletionPercentage: number;
  totalWatchTime: number;
}

export interface StudentContinueWatchingItem {
  enrollmentId: string;
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  instructorName: string;
  instructorAvatarUrl: string | null;
  watchPercentage: number;
  totalDurationWatchedInMinutes: number;
  totalDurationInMinutes: number;
  mostRecentlySeen: boolean;
  updatedAt: Date;
}

export interface StudentRecentTransaction {
  id: string;
  transactionId: string;
  courseId: string;
  courseTitle: string;
  courseThumbnailUrl: string | null;
  isCourseDeleted: boolean;
  instructorName: string;
  instructorAvatarUrl: string | null;
  amountPaid: number;
  paymentStatus: TransactionType["paymentStatus"];
  currency: string;
  amountPaidAt: Date | null;
  createdAt: Date;
}

export interface StudentRecentReview {
  reviewId: string;
  courseId: string;
  courseTitle: string;
  courseThumbnailUrl: string | null;
  instructorName: string;
  instructorAvatarUrl: string | null;
  rating: number;
  review: string;
  feedback: string;
  createdAt: Date;
}

export interface StudentDashboardData {
  stats: StudentDashboardStats;
  continueWatching: StudentContinueWatchingItem[];
  recentTransactions: StudentRecentTransaction[];
  recentReviews: StudentRecentReview[];
}


