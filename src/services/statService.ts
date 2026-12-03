import CourseModel from "../models/courseModel";
import EnrollmentModel from "../models/enrollmentModel";
import type { PlatformStats } from "../types/statType";

export const getPlatformStatsService = async (): Promise<PlatformStats> => {
  // Count of distinct student IDs in the enrollments collection
  // (this exactly represents users who are students AND have at least 1 course enrollment)
  const distinctStudents = await EnrollmentModel.distinct("student");
  const totalStudents = distinctStudents.length;

  // Count of all verified courses
  const totalCourses = await CourseModel.countDocuments({
    isVerified: true,
    verificationRejectionReason: null,
  });

  return { totalStudents, totalCourses };
};
