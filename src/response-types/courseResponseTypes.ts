// This file is intentionally framework-independent. Copy it directly into a
// frontend project; it has no backend imports and represents JSON values only.

import { AuthUser, SuccessApiResponse, ApiErrorResponse } from "./authResponseTypes";
import { Pagination } from "./userResponseTypes";

export type CourseLevel = "beginner" | "intermediate" | "advanced";

// Derived review status accepted by the `status` query param on API 12
// (GET /api/v1/courses) — see the integration guide for the mapping to
// isVerified/verificationRejectionReason.
export type CourseStatus = "verified" | "rejected" | "pendingReview";

// __v (an internal version number) is normally absent. Only old records may
// still contain it; ignore it.
export interface Course {
  _id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  price: number;
  level: CourseLevel;
  instructor: string;
  category: string;
  isVerified: boolean;
  verificationRejectionReason: string | null;
  lastVerificationRejectedAt: string | null;
  averageRating: number;
  totalReviews: number;
  totalStudentsEnrolled: number;
  totalDurationInMinutes: number;
  totalRevenueInstructor: number;
  totalRevenueAdmin: number;
  slug: string;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

// The joined instructor: the same public user fields as AuthUser
// (stripeOnboardingComplete is never included here).
export interface CourseInstructorSummary
  extends Omit<AuthUser, "stripeOnboardingComplete"> {
  __v?: number;
}

export interface CourseCategorySummary {
  _id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

// Course shape returned by the authenticated list/details endpoints (API 12,
// 13, 14, 19), where instructor/category ids are replaced by joined *Details
// objects. categoryDetails is missing when the course's category id does not
// match an existing category.
export interface CourseListItem extends Omit<Course, "instructor" | "category"> {
  instructorDetails: CourseInstructorSummary;
  categoryDetails?: CourseCategorySummary;
}

// Course shape returned by the public endpoints (API 15, 16, 17, 18) — same
// as CourseListItem but without videoUrl (those routes never sign one) and
// without the platform's financial totals or the admin's review notes.
export type PublicCourseListItem = Omit<
  CourseListItem,
  | "videoUrl"
  | "totalRevenueInstructor"
  | "totalRevenueAdmin"
  | "verificationRejectionReason"
  | "lastVerificationRejectedAt"
>;

// API 2: POST /api/v1/courses/upload-thumbnail
// Response: { status, message, data: { uploadUrl, fields, key } }
export interface UploadCourseThumbnailResponseData {
  uploadUrl: string;
  fields: Record<string, string>;
  key: string;
}

export type UploadCourseThumbnailResponse =
  | SuccessApiResponse<
      UploadCourseThumbnailResponseData,
      "Course thumbnail upload URL generated successfully"
    >
  | ApiErrorResponse;

// API 3: POST /api/v1/courses/upload-video
// Response: { status, message, data: { uploadUrl, fields, key } }
export interface UploadCourseVideoResponseData {
  uploadUrl: string;
  fields: Record<string, string>;
  key: string;
}

export type UploadCourseVideoResponse = 
  | SuccessApiResponse<
      UploadCourseVideoResponseData,
      "Course video upload URL generated successfully"
    >
  | ApiErrorResponse;

// API 4: POST /api/v1/courses
// Response: { status, message, data: { course } }
export interface CreateCourseResponseData {
  course: Course;
}

export type CreateCourseResponse =
  | SuccessApiResponse<
      CreateCourseResponseData,
      "Course created successfully, it will be reviewed by an Admin"
    >
  | ApiErrorResponse;

// API 5: PATCH /api/v1/courses/:id
// Response: { status, message, data: { course } }
export interface UpdateCourseResponseData {
  course: Course;
}

export type UpdateCourseResponse =
  | SuccessApiResponse<UpdateCourseResponseData, "Course updated successfully">
  | ApiErrorResponse;

// API 6: DELETE /api/v1/courses/:id
// Response: { status, message, data: null }
export type DeleteCourseResponse =
  | SuccessApiResponse<null, "Course deleted successfully">
  | ApiErrorResponse;

// API 1: PATCH /api/v1/courses/:id/verification
// Response: { status, message, data: { course } }
export interface UpdateCourseVerificationResponseData {
  course: Course;
}

export type UpdateCourseVerificationResponse =
  | SuccessApiResponse<
      UpdateCourseVerificationResponseData,
      "Course approved successfully" | "Course rejected successfully"
    >
  | ApiErrorResponse;

// API 7: POST /api/v1/courses/:id/payment-intent
// Response: { status, message, data: { clientSecret } }
export interface CreateCoursePaymentIntentResponseData {
  clientSecret: string | null;
}

export type CreateCoursePaymentIntentResponse =
  | SuccessApiResponse<
      CreateCoursePaymentIntentResponseData,
      "Payment intent created successfully"
    >
  | ApiErrorResponse;

// API 8: POST /api/v1/courses/:id/refund
// Response: { status, message, data: null }
export type RequestCourseRefundResponse =
  | SuccessApiResponse<
      null,
      "Refund initiated successfully. Your money will be returned within 5-10 business days"
    >
  | ApiErrorResponse;

// API 9: GET /api/v1/courses/:id/refund-eligibility
// Response: { status, message, data: { eligibility } }
export interface CourseRefundEligibility {
  eligible: boolean;
  reason: string | null;
  paymentStatus: "pending" | "paid" | "failed" | "refund_processing" | "refunded";
  watchPercentage: number;
  daysSincePurchase: number | null;
  daysRemaining: number | null;
}

export interface GetCourseRefundEligibilityResponseData {
  eligibility: CourseRefundEligibility;
}

export type GetCourseRefundEligibilityResponse =
  | SuccessApiResponse<
      GetCourseRefundEligibilityResponseData,
      "Refund eligibility fetched successfully"
    >
  | ApiErrorResponse;

// API 10: GET /api/v1/courses/:id/completion-status
// Response: { status, message, data: { completionPercentage, completed } }
export interface GetCourseCompletionStatusResponseData {
  completionPercentage: number;
  completed: boolean;
}

export type GetCourseCompletionStatusResponse =
  | SuccessApiResponse<
      GetCourseCompletionStatusResponseData,
      "Course completion status fetched successfully"
    >
  | ApiErrorResponse;

// API 11: GET /api/v1/courses/:id/issue-certificate
// Response: { status, message, data: IssueCourseCertificateResponseData }
export interface IssueCourseCertificateResponseData {
  certificateId: string;
  enrollmentId: string;
  title: string;
  subtitle: string;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  courseLevel: CourseLevel;
  courseDurationInMinutes: number;
  instructorName: string;
  categoryName: string | null;
  watchPercentage: number;
  issuedAt: string;
  completedAt: string;
  platformName: string;
  issuer: string;
  student: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  };
  course: {
    id: string;
    title: string;
    slug: string;
    level: CourseLevel;
    totalDurationInMinutes: number;
    categoryName: string | null;
    thumbnailUrl: string | null;
  };
  instructor: {
    id: string;
    fullName: string;
    bio: string;
    avatarUrl: string | null;
  };
}

export type IssueCourseCertificateResponse =
  | SuccessApiResponse<
      IssueCourseCertificateResponseData,
      "Certificate issued successfully"
    >
  | ApiErrorResponse;

// API 12: GET /api/v1/courses
// Response: { status, message, data: { courses, pagination } }
// If the request uses `projection`, the courses hold only the requested fields
// plus _id and videoUrl; every other field is missing (see the guide).
export interface GetCoursesResponseData {
  courses: CourseListItem[];
  pagination: Pagination;
}

export type GetCoursesResponse =
  | SuccessApiResponse<GetCoursesResponseData, "Courses fetched successfully">
  | ApiErrorResponse;

// API 17: GET /api/v1/courses/public
// Response: { status, message, data: { courses, pagination } }
export interface GetPublicCoursesResponseData {
  courses: PublicCourseListItem[];
  pagination: Pagination;
}

export type GetPublicCoursesResponse =
  | SuccessApiResponse<
      GetPublicCoursesResponseData,
      "Courses fetched successfully"
    >
  | ApiErrorResponse;

// API 15: GET /api/v1/courses/featured
// Response: { status, message, data: { courses } }
export interface GetFeaturedCoursesResponseData {
  courses: PublicCourseListItem[];
}

export type GetFeaturedCoursesResponse =
  | SuccessApiResponse<
      GetFeaturedCoursesResponseData,
      "Featured courses fetched successfully"
    >
  | ApiErrorResponse;

// API 16: GET /api/v1/courses/trending
// Response: { status, message, data: { courses } }
export interface GetTrendingCoursesResponseData {
  courses: PublicCourseListItem[];
}

export type GetTrendingCoursesResponse =
  | SuccessApiResponse<
      GetTrendingCoursesResponseData,
      "Trending courses fetched successfully"
    >
  | ApiErrorResponse;

// API 19: GET /api/v1/courses/:id
// Response: { status, message, data: { course } }
// Always the joined shape (instructorDetails/categoryDetails, same as
// CourseListItem) — see the integration guide for the per-role access rules.
export interface GetCourseDetailsResponseData {
  course: CourseListItem;
}

export type GetCourseDetailsResponse =
  | SuccessApiResponse<
      GetCourseDetailsResponseData,
      "Course details fetched successfully"
    >
  | ApiErrorResponse;

// API 18: GET /api/v1/courses/:id/public
// Response: { status, message, data: { course } }
export interface GetPublicCourseDetailsResponseData {
  course: PublicCourseListItem;
}

export type GetPublicCourseDetailsResponse =
  | SuccessApiResponse<
      GetPublicCourseDetailsResponseData,
      "Course details fetched successfully"
    >
  | ApiErrorResponse;

// API 14: GET /api/v1/courses/instructor/:id
// Admin or Student. Same response envelope as API 12 (GetCoursesResponse) — the
// data shape is identical, only the success message differs.
// Role-based visibility:
//   Admin   → all courses of the instructor (verified + unverified + rejected)
//   Student → only verified courses of the instructor (isVerified: true, verificationRejectionReason: null)
// Response: { status, message, data: { courses, pagination } }
export type GetInstructorCoursesResponseData = GetCoursesResponseData;

export type GetInstructorCoursesResponse =
  | SuccessApiResponse<
      GetInstructorCoursesResponseData,
      "Instructor's courses fetched successfully"
    >
  | ApiErrorResponse;

// API 13: GET /api/v1/courses/student/:id
// Admin or Instructor. Admins see all courses the student is enrolled in;
// instructors see only that student's enrollments in their own courses.
// Same response envelope as API 12 (GetCoursesResponse) — the data shape is
// identical, only the success message differs.
// Response: { status, message, data: { courses, pagination } }
export type GetStudentCoursesResponseData = GetCoursesResponseData;

export type GetStudentCoursesResponse =
  | SuccessApiResponse<
      GetStudentCoursesResponseData,
      "Student's courses fetched successfully"
    >
  | ApiErrorResponse;
