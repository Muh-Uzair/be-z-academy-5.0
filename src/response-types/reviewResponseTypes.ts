// This file is intentionally framework-independent. Copy it directly into a
// frontend project; it has no backend imports and represents JSON values only.

import { AuthUser, SuccessApiResponse, ApiErrorResponse } from "./authResponseTypes";
import { Pagination } from "./userResponseTypes";

// The joined reviewer/instructor: the same public user fields as AuthUser
// (stripeOnboardingComplete is never included here).
// __v (an internal version number) is normally absent. Only old records may
// still contain it; ignore it.
export interface ReviewUserSummary
  extends Omit<AuthUser, "stripeOnboardingComplete"> {
  __v?: number;
}

// Every review endpoint joins the raw course document as courseDetails
// without computing thumbnailUrl/videoUrl (that only happens on the course
// endpoints themselves) — thumbnailKey/videoKey are stripped for safety, but
// no image/video URL is available here. Fetch GET /courses/:id separately
// if you need to display the course's thumbnail or video.
export interface ReviewCourseSummary {
  _id: string;
  title: string;
  description: string;
  price: number;
  level: "beginner" | "intermediate" | "advanced";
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

export interface Review {
  _id: string;
  rating: number;
  feedback: string;
  reviewByDetails: ReviewUserSummary;
  courseDetails: ReviewCourseSummary;
  instructorDetails: ReviewUserSummary;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

// Review shape returned by the public endpoints (API 5 and 6): no email on
// the reviewer or instructor, and none of the course's financial totals or
// the admin's review notes.
export interface PublicReview
  extends Omit<Review, "reviewByDetails" | "courseDetails" | "instructorDetails"> {
  reviewByDetails: Omit<ReviewUserSummary, "email">;
  courseDetails: Omit<
    ReviewCourseSummary,
    | "totalRevenueInstructor"
    | "totalRevenueAdmin"
    | "verificationRejectionReason"
    | "lastVerificationRejectedAt"
  >;
  instructorDetails: Omit<ReviewUserSummary, "email">;
}

// The create/update endpoints return the plain Mongoose document (no
// lookups performed), so reviewBy/course/instructor come back as raw ids
// rather than joined *Details summaries.
export interface ReviewDocument {
  _id: string;
  rating: number;
  feedback: string;
  reviewBy: string;
  course: string;
  instructor: string;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

// API 1: POST /api/v1/reviews
// Response: { status, message, data: { review } }
export interface CreateReviewResponseData {
  review: ReviewDocument;
}

export type CreateReviewResponse =
  | SuccessApiResponse<CreateReviewResponseData, "Review created successfully">
  | ApiErrorResponse;

// API 5: GET /api/v1/reviews
// Response: { status, message, data: { reviews, pagination } }
// If the request uses `projection`, the reviews hold only the requested fields
// plus _id; every other field is missing (see the guide).
export interface GetReviewsResponseData {
  reviews: PublicReview[];
  pagination: Pagination;
}

export type GetReviewsResponse =
  | SuccessApiResponse<GetReviewsResponseData, "Reviews fetched successfully">
  | ApiErrorResponse;

// API 3: GET /api/v1/reviews/course/:courseId
// Student: returns the single review left by the logged-in student for that course.
// Admin: returns all reviews for that course (paginated).
// Instructor: returns all reviews for that course if it belongs to them (paginated).
export interface GetReviewsByCourseIdStudentResponseData {
  review: Review | null;
}

export type GetReviewsByCourseIdStudentResponse =
  | SuccessApiResponse<
      GetReviewsByCourseIdStudentResponseData,
      "Review details fetched successfully"
    >
  | ApiErrorResponse;

// If the request uses `projection`, the reviews hold only the requested fields
// plus _id; every other field is missing (see the guide).
export interface GetReviewsByCourseIdResponseData {
  reviews: Review[];
  pagination: Pagination;
}

export type GetReviewsByCourseIdResponse =
  | SuccessApiResponse<
      GetReviewsByCourseIdResponseData,
      "Reviews fetched successfully"
    >
  | ApiErrorResponse;

// API 6: GET /api/v1/reviews/:id
// Response: { status, message, data: { review } }
export interface GetReviewDetailsResponseData {
  review: PublicReview;
}

export type GetReviewDetailsResponse =
  | SuccessApiResponse<
      GetReviewDetailsResponseData,
      "Review details fetched successfully"
    >
  | ApiErrorResponse;

// API 2: PATCH /api/v1/reviews/:id
// Response: { status, message, data: { review } }
export interface UpdateReviewResponseData {
  review: ReviewDocument;
}

export type UpdateReviewResponse =
  | SuccessApiResponse<UpdateReviewResponseData, "Review updated successfully">
  | ApiErrorResponse;

// API 4: DELETE /api/v1/reviews/:id
// Response: { status, message, data: null }
export type DeleteReviewResponse =
  | SuccessApiResponse<null, "Review deleted successfully">
  | ApiErrorResponse;
