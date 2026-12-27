// This file is intentionally framework-independent. Copy it directly into a
// frontend project; it has no backend imports and represents JSON values only.

import { AuthUser, SuccessApiResponse, ApiErrorResponse } from "./authResponseTypes";

// Public user shape returned by the user-management endpoints.
// Instructor details may additionally include stripeOnboardingComplete.
export type UserDetails = AuthUser;

export type UserRole = "admin" | "instructor" | "student";

export interface Pagination {
  page: number;
  limit: number;
  totalDocuments: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// API 8: GET /api/v1/users/instructors
// Response: { status, message, data: { instructors, pagination } }
// If the request uses `projection`, the instructors hold only the requested fields
// plus _id and avatar; every other field is missing (see the guide).
export interface GetInstructorsResponseData {
  instructors: UserDetails[];
  pagination: Pagination;
}

export type GetInstructorsResponse =
  | SuccessApiResponse<
      GetInstructorsResponseData,
      "Instructors fetched successfully"
    >
  | ApiErrorResponse;

// API 9: GET /api/v1/users/instructors/public
// Response: { status, message, data: { instructors, pagination } }
// If the request uses `projection`, the instructors hold only the requested fields
// plus _id and avatar; every other field is missing (see the guide).
export interface GetPublicInstructorsResponseData {
  instructors: UserDetails[];
  pagination: Pagination;
}

export type GetPublicInstructorsResponse =
  | SuccessApiResponse<
      GetPublicInstructorsResponseData,
      "Public instructors fetched successfully"
    >
  | ApiErrorResponse;

// API 7: GET /api/v1/users/students
// Response: { status, message, data: { students, pagination } }
// Allowed callers: Admin or Instructor.
// - Admin: Returns all registered users with role: "student" (even if not enrolled in any course).
// - Instructor: Returns only students enrolled in at least one of their own courses.
// If the request uses `projection`, the students hold only the requested fields
// plus _id and avatar; every other field is missing (see the guide).
export interface GetStudentsResponseData {
  students: UserDetails[];
  pagination: Pagination;
}

export type GetStudentsResponse =
  | SuccessApiResponse<GetStudentsResponseData, "Students fetched successfully">
  | ApiErrorResponse;

// API 3: GET /api/v1/users/user/:id
// Response: { status, message, data: { user } }
// `message` is "<Role> details fetched successfully" for the requested role.
// Allowed callers: admin, student, or instructor. An instructor may request
// student details only when the student is enrolled in one of that
// instructor's courses.
export interface GetUserDetailsResponseData {
  user: UserDetails;
}

export type GetUserDetailsResponse =
  | SuccessApiResponse<
      GetUserDetailsResponseData,
      `${string} details fetched successfully`
    >
  | ApiErrorResponse;

// API 1: PATCH /api/v1/users/user/:id/verification
// Response: { status, message, data: { user } }
// `message` is "<Role> approved successfully" or "<Role> rejected successfully".
export interface UpdateUserVerificationResponseData {
  user: UserDetails;
}

export type UpdateUserVerificationResponse =
  | SuccessApiResponse<
      UpdateUserVerificationResponseData,
      `${string} approved successfully` | `${string} rejected successfully`
    >
  | ApiErrorResponse;

// API 2: GET /api/v1/users/get-instructor-onboarding-link
// Response: { status, message, data: { url } }
export interface GetInstructorOnboardingLinkResponseData {
  url: string;
}

export type GetInstructorOnboardingLinkResponse =
  | SuccessApiResponse<
      GetInstructorOnboardingLinkResponseData,
      "Stripe onboarding link generated successfully"
    >
  | ApiErrorResponse;

// API 4: GET /api/v1/users/profile
// Response: { status, message, data: { user } }
export interface GetProfileResponseData {
  user: UserDetails;
}

export type GetProfileResponse =
  | SuccessApiResponse<GetProfileResponseData, "Profile fetched successfully">
  | ApiErrorResponse;

// API 5: PATCH /api/v1/users/profile
// Response: { status, message, data: { user } }
export interface UpdateProfileResponseData {
  user: UserDetails;
}

export type UpdateProfileResponse =
  | SuccessApiResponse<UpdateProfileResponseData, "Profile updated successfully">
  | ApiErrorResponse;

// API 6: POST /api/v1/users/profile/upload-avatar
// Response: { status, message, data: { uploadUrl, fields, key } }
export interface UploadAvatarResponseData {
  uploadUrl: string;
  fields: Record<string, string>;
  key: string;
}

export type UploadAvatarResponse =
  | SuccessApiResponse<UploadAvatarResponseData, "Avatar upload URL generated successfully">
  | ApiErrorResponse;
